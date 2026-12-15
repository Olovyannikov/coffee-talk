import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join} from 'node:path'
import {observeTrack, playlist} from './baristas-hls.mjs'

const vod = rate => playlist([
  '#EXTM3U', '#EXT-X-MAP:URI="init.mp4"',
  ...Array.from({length:1466}, (_, i) => '#EXTINF:4,\n' + i + '.m4s'),
  '#EXT-X-ENDLIST'
].join('\n'), 'https://cdn.userplay.live/' + rate + '/index.m3u8')
const frame = Buffer.from('mdat data')
const init = Buffer.from('moov 480')

test('Смена заголовка после 11 частей и продолжение из старой папки', t => {
  const dir = mkdtempSync(join(tmpdir(), 'baristas-hls-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const low = vod('480'), high = vod('720')
  const folder = dirname(observeTrack(dir, 'video', low).file)
  writeFileSync(join(folder,'init-0.mp4'),init)
  for (let i=0; i<11; i++) writeFileSync(join(folder,i+'.m4s'),frame)
  const track = observeTrack(dir,'video',low)
  assert.equal(track.firstGap,44)
  track.accept(low.parts[0].init,init)
  track.register(high)
  track.accept(high.parts[11].url,frame)
  assert.equal(track.firstGap,44)
  track.accept(high.parts[0].init,Buffer.from('moov 720'))
  assert.equal(track.firstGap,48)
  // Другое содержимое заголовка при том же URL.
  track.accept(high.parts[0].init,Buffer.from('moov changed'))
  track.accept(high.parts[12].url,frame)
  const resumed = observeTrack(dir,'video',high)
  assert.equal(resumed.firstGap,52)
  assert.deepEqual(readFileSync(join(folder,'init-0.mp4')),init)
  assert.equal(resumed.missing,1453)
  assert.equal(resumed.complete,false)
})
