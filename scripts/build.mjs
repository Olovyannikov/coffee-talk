import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const base = process.argv[2] || '/'
for (const [entry, folder] of [['slides.md', ''], ['deep.md', 'deep/']]) {
  const out = 'dist/' + folder
  const prefix = base + folder
  execFileSync('slidev', [
    'build', entry, '--out', out, '--base', prefix, '--router-mode', 'hash',
  ], { stdio: 'inherit' })

  const html = readFileSync(out + 'index.html', 'utf8')
  if (!html.includes('src="' + prefix + 'assets/'))
    throw new Error('Проверьте пути к ресурсам в ' + out + 'index.html')
}
