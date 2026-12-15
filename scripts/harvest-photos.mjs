import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'

const commons = 'https://upload.wikimedia.org/wikipedia/commons/'
const photos = [
  commons + '7/72/Coffee_farmers_harvesting_coffee.jpg',
  commons + 'e/e3/Plantation_Coffee_Harvester_Kaui_2020.jpg',
]

await mkdir('public/photos', { recursive: true })
for (const path of photos) {
  const local = 'public/photos/' + path.split('/').pop()
  if (existsSync(local)) continue

  try {
    const response = await fetch(path, {
      signal: AbortSignal.timeout(60000),
    })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const data = Buffer.from(await response.arrayBuffer())
    if (data.readUInt16BE(0) !== 0xffd8 || data.lastIndexOf(Buffer.from([0xff, 0xd9])) < 1024)
      throw new Error('Файл не является JPEG')
    await writeFile(local, data, { flag: 'wx' })
    console.log('Сохранено', local)
  }
  catch (error) {
    console.error(local, error.cause?.message || error.message)
    process.exitCode = 1
  }
}
