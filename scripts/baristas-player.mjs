// Открываем только страницу фильма в отдельном временном профиле Chrome.
import {allowed, playlist, observeTrack} from './baristas-hls.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'

const profile = mkdtempSync(join(tmpdir(), 'coffee-baristas-'))
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--no-first-run', '--no-default-browser-check', '--remote-debugging-pipe',
  '--user-data-dir=' + profile, 'about:blank'
], {stdio:['ignore','ignore','ignore','pipe','pipe']})

const pending = new Map(), frames = new Set(), requests = new Map()
const tracks = new Map(), backlog = []
let master, needsSound = false, failure, lastProgress = Date.now()
const dir = process.argv[3]
const needVideo = process.argv[4] !== 'subs'
const needSubs = process.argv[4] !== 'video'
let denied = false
let sequence = 0, buffer = '', subtitles = false, closed = false
function send(method, params={}, sessionId) {
  return new Promise((resolve, reject) => {
    if (closed) return reject(new Error("Окно Chrome закрыто."))
    const id = ++sequence
    const timeout = setTimeout(() => {
      pending.delete(id)
      reject(new Error('Chrome не ответил на ' + method))
    }, 60000)
    pending.set(id, msg => {
      clearTimeout(timeout)
      if (msg.error) reject(new Error('Chrome не выполнил ' + method))
      else resolve(msg.result)
    })
    chrome.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0')
  })
}
async function watch(session) {
  await send('Network.enable', {maxResourceBufferSize:12000000, maxTotalBufferSize:48000000}, session)
  await send('Target.setAutoAttach', {autoAttach:true, waitForDebuggerOnStart:true,
    flatten:true, filter:[{type:'iframe'}, {exclude:true}]}, session)
  frames.add(session)
}
function handle(msg) {
  if (pending.has(msg.id)) {
    pending.get(msg.id)(msg)
    pending.delete(msg.id)
  } else if (msg.method === 'Target.attachedToTarget') {
    const child = msg.params.sessionId
    watch(child).catch(()=>{}).finally(() =>
      send('Runtime.runIfWaitingForDebugger', {}, child).catch(()=>{}))
  } else if (msg.method === 'Target.detachedFromTarget') {
    frames.delete(msg.params.sessionId)
  } else if (msg.method === 'Network.responseReceived') {
    const {url, status, mimeType} = msg.params.response
    if (!allowed(url)) return
    const path = new URL(url).pathname
    const sub = /sub_rus[^/]*\.vtt$/i.test(path)
    const manifest = /\.m3u8$/i.test(path) || /mpegurl/i.test(mimeType)
    const media = /\.(m4s|mp4|ts|aac|m4a)$/i.test(path) ||
      /^(video\/|audio\/|application\/octet-stream)/i.test(mimeType)
    if (!(needSubs && sub) && !(needVideo && (manifest || media))) return
    if (status === 403 || status === 401) denied = true
    if (status >= 200 && status < 300)
      requests.set(msg.sessionId + ':' + msg.params.requestId, {url, sub, manifest})
  } else if (msg.method === 'Network.loadingFailed') {
    requests.delete(msg.sessionId + ':' + msg.params.requestId)
  } else if (msg.method === 'Network.loadingFinished') {
    const {requestId} = msg.params
    const key = msg.sessionId + ':' + requestId
    const item = requests.get(key)
    if (!item) return
    requests.delete(key)
    send('Network.getResponseBody',{requestId},msg.sessionId).then(({body,base64Encoded}) => {
      const bytes = Buffer.from(body,base64Encoded ? 'base64' : 'utf8')
      if (item.sub) saveVtt(bytes.toString())
      else if (item.manifest || bytes.toString('ascii',0,7) === '#EXTM3U')
        register(item.url,bytes.toString())
      else if (!savePart(item.url,bytes)) {
        backlog.push([item.url,bytes])
        if (backlog.length > 10) backlog.shift()
      }
    },() => { /* При перемотке плеер иногда отменяет отдельные ответы. */ })
      .catch(error => { failure = error })
  }
}

// Только ответы нормального воспроизведения. Запросов к медиасерверу здесь нет.
function savePart(url, bytes) {
  for (const track of tracks.values()) {
    if (track.accept(url,bytes)) {
      lastProgress = Date.now()
      return true
    }
  }
  return false
}
function register(url, text) {
  if (!text.trim().startsWith('#EXTM3U')) return
  const track = playlist(text,url)
  if (track.video) {
    master = track
    needsSound = Boolean(master.audio)
    return
  }
  const kind = master?.audio && new URL(master.audio).pathname === new URL(url).pathname ? 'audio' : 'video'
  if (tracks.has(kind)) tracks.get(kind).register(track)
  else tracks.set(kind, observeTrack(dir,kind,track))
  lastProgress = Date.now()
  for (const [link,bytes] of backlog.splice(0)) savePart(link,bytes)
}
function saveVtt(text) {
  if (!needSubs || subtitles || !text.trim().startsWith('WEBVTT') || !text.includes('-->') || !/[а-яё]/i.test(text)) return
  writeFileSync(join(dir,'russian.vtt'), text)
  subtitles = true
  console.error('Получены русские субтитры.')
}

// Берём готовые реплики у плеера, если он уже обработал дорожку.
function cues() {
  const track = document.querySelector('video track[language="rus"],video track[srclang="ru"],video track[src*="sub_rus"]')
  if (track?.readyState !== 2 || !track.track.cues?.length) return ''
  const stamp = t => new Date(Math.round(t*1000)).toISOString().slice(11,23)
  return 'WEBVTT\n\n' + Array.from(track.track.cues, c =>
    stamp(c.startTime) + ' --> ' + stamp(c.endTime) + '\n' + c.text).join('\n\n') + '\n'
}

chrome.stdio[4].setEncoding('utf8')
chrome.stdio[4].on('data', chunk => {
  buffer += chunk
  let end
  while ((end=buffer.indexOf('\0')) >= 0) {
    handle(JSON.parse(buffer.slice(0,end)))
    buffer = buffer.slice(end+1)
  }
})
function finish() {
  closed = true
  for (const resolve of pending.values()) resolve({error:true})
  pending.clear()
}
chrome.on('error',finish)
chrome.once('exit',finish)
chrome.stdio[3].on('error',finish)

try {
  const {targetInfos} = await send('Target.getTargets')
  const page = targetInfos.find(t=>t.type==='page' && t.url==='about:blank')
    || await send('Target.createTarget',{url:'about:blank'})
  const {sessionId} = await send('Target.attachToTarget',{targetId:page.targetId,flatten:true})
  await watch(sessionId)
  await send('Page.navigate',{url:process.argv[2]},sessionId)
  console.error('Нажмите Play и оставьте фильм воспроизводиться с начала без перемотки.')
  if (needSubs) console.error('Включите русские субтитры в плеере.')
  const start = Date.now()
  while (!closed) {
    await wait(1000)
    if (failure) throw failure
    if (needSubs && !subtitles) await Promise.all([...frames].map(async id => {
      try {
        const {result} = await send('Runtime.evaluate', {returnByValue:true, expression:
          '(' + cues + ')()'}, id)
        if (result?.value) saveVtt(result.value)
      } catch { /* Плеер может менять фрейм при старте. */ }
    }))
    if (denied) throw Error('Сам плеер получил отказ в доступе. Сохранение остановлено.')
    if (!needVideo && subtitles) break
    if (needVideo && tracks.get('video')?.complete && (!needsSound || tracks.get('audio')?.complete)) break
    if ((!needVideo || !tracks.size) && Date.now()-start > 180000)
      throw Error(needVideo ? 'Не получен плейлист с фрагментами фильма.' : 'Нет русских субтитров.')
    if (tracks.size && Date.now()-lastProgress > 240000)
      throw Error('Плеер четыре минуты не передавал фрагментов выбранного качества.')
  }
  const files = []
  if (needVideo) {
    for (const kind of (needsSound ? ['video','audio'] : ['video'])) {
      const track = tracks.get(kind)
      if (!track?.complete) throw Error('Воспроизведение закончилось до получения всех фрагментов.')
      files.push(track.file)
    }
  }
  process.stdout.write(JSON.stringify(files))
} catch (error) {
  console.error(error.message)
  for (const track of tracks.values()) {
    const t = track.firstGap
    if (t !== null) console.error('Не хватает фрагментов:',track.missing,
      'Первый пропуск около', Math.floor(t/60)+':'+String(t%60).padStart(2,'0'))
  }
  process.exitCode = 1
} finally {
  if (!closed) {
    chrome.kill('SIGTERM')
    await Promise.race([new Promise(done=>chrome.once('exit',done)),wait(2000)])
  }
  if (closed) rmSync(profile,{recursive:true,force:true,maxRetries:3})
}
