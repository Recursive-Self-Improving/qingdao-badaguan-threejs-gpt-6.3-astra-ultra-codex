import { build } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// No web server or remote requests are needed for this distribution.
const { output } = await build({
  configFile: false,
  base: './',
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: 2_000_000,
    chunkSizeWarningLimit: 3000,
  },
})
const [js, css, html] = ['.js', '.css', '.html'].map((ext) => output.find((o) => o.fileName.endsWith(ext)))
const notices = await Promise.all(
  ['OFL.txt', 'THREE-LICENSE.txt'].map((f) => readFile('public/' + f, 'utf8')),
)
const icon = await readFile('src/mark.svg', 'base64')
const page = html.source
  .replace(/<link rel="icon" [^>]+>/, () => '<link rel="icon" href="data:image/svg+xml;base64,' + icon + '">')
  .replace(/<script [^>]+><\/script>/, () => '<script type="module">' + js.code + '</script>')
  .replace(/<link rel="stylesheet" [^>]+>/, () => '<style>' + css.source + '</style>')
  .replace('</body>', () => '<pre hidden>' + notices.join('\n') + '</pre></body>')
await mkdir('dist', { recursive: true })
await writeFile('dist/Badaguan.html', page)
