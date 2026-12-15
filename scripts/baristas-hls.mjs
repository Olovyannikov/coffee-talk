// Локальный плейлист содержит только проверенные имена файлов и длительности.
// URL, заголовки запросов и данные сеанса не записываются на диск.
import {mkdirSync, writeFileSync, renameSync, existsSync, readFileSync, readdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

export function allowed(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      /(^|\.)(userplay\.live|cino\.club)$/.test(url.hostname)
  } catch { return false }
}

function absolute(path, base) {
  const url = new URL(path, base).href
  if (!allowed(url)) throw Error('Адрес фрагмента не относится к плееру фильма.')
  return url
}

function attributes(line) {
  return Object.fromEntries([...line.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)]
    .map(([, key, value]) => [key, value.replace(/^"|"$/g, '')]))
}

export function playlist(text, base) {
  const lines = text.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  if (lines[0] !== '#EXTM3U') throw Error('Плеер вернул данные в неизвестном формате.')
  const variants = [], audio = [], parts = []
  let variant, init, duration, discontinuity = false
  for (const line of lines) {
    if (/^#EXT-X-(SESSION-)?KEY:/.test(line) && attributes(line).METHOD !== 'NONE')
      throw Error('Поток зашифрован. Сохранение остановлено.')
    if (/^#EXT-X-(BYTERANGE|GAP)/.test(line)) throw Error('Этот вариант разметки HLS не поддерживается.')
    if (line.startsWith('#EXT-X-STREAM-INF:')) variant = attributes(line)
    if (line.startsWith('#EXT-X-MEDIA:')) {
      const entry = attributes(line)
      if (entry.TYPE === 'AUDIO' && entry.URI) audio.push(entry)
    }
    if (line.startsWith('#EXT-X-MAP:')) {
      const map = attributes(line)
      if (!map.URI || map.BYTERANGE) throw Error('Не поддерживается разметка начального фрагмента.')
      init = absolute(map.URI, base)
    }
    if (line === '#EXT-X-DISCONTINUITY') discontinuity = true
    if (line.startsWith('#EXTINF:')) duration = Number(line.slice(8).split(',')[0])
    if (line.startsWith('#')) continue
    if (variant) {
      variants.push({...variant, url:absolute(line, base)})
      variant = undefined
    } else {
      if (!(duration > 0 && duration < 600)) throw Error('Нет длительности фрагмента.')
      parts.push({url:absolute(line, base), duration, init, discontinuity})
      duration = undefined
      discontinuity = false
    }
  }
  if (variants.length) {
    const best = variants.sort((a,b) => Number(b.BANDWIDTH) - Number(a.BANDWIDTH))[0]
    const tracks = audio.filter(a => a['GROUP-ID'] === best.AUDIO)
    const sound = tracks.find(a => /^ru/i.test(a.LANGUAGE)) || tracks.find(a => a.DEFAULT === 'YES') || tracks[0]
    return {video:best.url, audio:sound && absolute(sound.URI, base)}
  }
  const total = parts.reduce((s,p) => s + p.duration, 0)
  if (!lines.includes('#EXT-X-ENDLIST') || total < 5100 || total > 6600)
    throw Error('Длительность плейлиста не соответствует полной версии Baristas.')
  return {parts}
}

export function observeTrack(dir, kind, track) {
  if (!track.parts) throw Error('Ожидался плейлист с фрагментами фильма.')
  const {parts} = track
  const lines = ['#EXTM3U', '#EXT-X-VERSION:7',
    '#EXT-X-TARGETDURATION:' + Math.ceil(Math.max(...parts.map(p => p.duration)))]
  const jobs = []
  let lastInit
  for (const [i, part] of parts.entries()) {
    if (part.discontinuity) lines.push('#EXT-X-DISCONTINUITY')
    if (part.init && part.init !== lastInit) {
      const name = 'init-' + i + '.mp4'
      jobs.push({url:part.init, name})
      lines.push('#EXT-X-MAP:URI="' + name + '"')
      lastInit = part.init
    }
    const ext = part.init ? 'm4s' : /\.aac$/i.test(new URL(part.url).pathname) ? 'aac' : 'ts'
    const name = i + '.' + ext
    lines.push('#EXTINF:' + part.duration + ',', name)
    jobs.push({url:part.url, name})
  }
  lines.push('#EXT-X-ENDLIST')
  const index = lines.join('\n') + '\n'
  const hash = createHash('sha256').update(index).digest('hex').slice(0,16)
  const folder = join(dir, kind + '-' + hash)
  mkdirSync(folder, {recursive:true})
  const file = join(folder, 'local.m3u8')
  // Уже записанные фрагменты остаются привязаны к своему init. При
  // переключении плейлиста сохраняем новые под отдельными именами.
  const chunks = jobs.filter(j => !j.name.startsWith('init-'))
  const chosen = new Map()
  const byURL = new Map(), paths = new Map()
  const streams = new Map()
  const names = new Set(readdirSync(folder))
  let previousInit
  const hashOf = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const atomic = (name, bytes) => {
    const path = join(folder,name)
    writeFileSync(path + '.part', bytes)
    renameSync(path + '.part', path)
  }
  const legacy = 'init-0.mp4'
  const legacyId = names.has(legacy) ? hashOf(readFileSync(join(folder,legacy))) : null
  const initName = id => id === legacyId ? legacy : 'init-' + id + '.mp4'
  for (const [i, job] of chunks.entries()) {
    if (parts[i].init && parts[i].init !== parts[i-1]?.init) previousInit = 'init-' + i + '.mp4'
    if (names.has(job.name) && (!previousInit || names.has(previousInit)))
      chosen.set(i,{name:job.name, init:previousInit})
  }
  for (const name of names) {
    const found = /^(\d+)-([a-f0-9]{16})\.m4s$/.exec(name)
    if (!found) continue
    const i = Number(found[1]), init = initName(found[2])
    if (i < parts.length && names.has(init)) chosen.set(i,{name,init})
  }
  const progress = () => console.error(kind === 'video' ? 'Видео' : 'Звук',
    chosen.size, 'из', parts.length)
  function finish() {
    if (chosen.size !== parts.length) return
    const local = lines.slice(0,3)
    let last
    for (const [i,part] of parts.entries()) {
      const {init,name} = chosen.get(i)
      if (part.discontinuity || (last && last !== init)) local.push('#EXT-X-DISCONTINUITY')
      if (init && last !== init) local.push('#EXT-X-MAP:URI="' + init + '"')
      last = init
      local.push('#EXTINF:' + part.duration + ',', name)
    }
    atomic('local.m3u8',local.join('\n') + '\n#EXT-X-ENDLIST\n')
  }
  function bind(url, job) {
    byURL.set(url,job)
    const path = new URL(url).pathname
    const prev = paths.get(path)
    paths.set(path,prev === undefined || (prev?.i === job.i && prev?.stream === job.stream) ? job : null)
  }
  function register(next) {
    if (next.parts.length !== parts.length)
      throw Error('У нового варианта другая разбивка по времени. Сохранённые части не изменены.')
    let drift = 0
    for (const [i, part] of next.parts.entries()) {
      drift += part.duration - parts[i].duration
      if (Math.abs(drift) > 0.1 || !!part.init !== !!parts[i].init)
        throw Error('Временные границы фрагментов не совпадают. Сборка остановлена.')
      if (part.init && !streams.has(part.init)) {
        const stream = {waiting:new Map()}
        streams.set(part.init,stream)
        bind(part.init,{stream})
      }
      bind(part.url,{i,stream:streams.get(part.init)})
    }
  }
  function storePart(i,stream,bytes) {
    if (chosen.has(i)) return
    if (stream && !stream.id) {
      if (stream.waiting.size >= 12) throw Error('От плеера не получен заголовок новой дорожки.')
      stream.waiting.set(i,bytes)
      return
    }
    if (!bytes.length || /^\s*<(!doctype|html)/i.test(bytes.toString('ascii', 0, 100)))
      throw Error('Плеер получил пустой ответ вместо медиафайла.')
    if (stream && !bytes.includes(Buffer.from('mdat'))) throw Error('Фрагмент не содержит медиаданных.')
    const name = stream ? i + '-' + stream.id + '.m4s' : chunks[i].name
    atomic(name, bytes)
    chosen.set(i,{name,init:stream?.name})
    if (chosen.size <= 15 || chosen.size % 25 === 0 || chosen.size === parts.length) progress()
    finish()
  }
  function accept(url, bytes) {
    const job = byURL.get(url) || paths.get(new URL(url).pathname)
    if (!job) return false
    const {i,stream} = job
    if (i !== undefined) storePart(i,stream,bytes)
    else {
      if (!bytes.includes(Buffer.from('moov'))) throw Error('Неполный заголовок MP4.')
      stream.id = hashOf(bytes)
      stream.name = initName(stream.id)
      if (!existsSync(join(folder,stream.name))) atomic(stream.name,bytes)
      for (const [n,data] of stream.waiting) storePart(n,stream,data)
      stream.waiting.clear()
    }
    return true
  }
  register(track)
  progress()
  finish()
  return {
    file, accept, register,
    get complete() { return chosen.size === parts.length },
    get missing() { return parts.length - chosen.size },
    get firstGap() {
      const i = parts.findIndex((_,n) => !chosen.has(n))
      return i < 0 ? null : Math.floor(parts.slice(0,i).reduce((sum,p) => sum + p.duration,0))
    }
  }
}
