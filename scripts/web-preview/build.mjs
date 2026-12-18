// Dedicated web build. Never point the ordinary dev or release build at these fixtures.
import {build} from 'vite'
import {readFile} from 'node:fs/promises'
import {review} from './b11/review.mjs'

const entry = '/src/main.tsx'
const banner = '<main className="main-content">'
const replaced = new Set()
function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw Error('Check the preview entry point: ' + before)
  return source.replace(before, after)
}

await build({
  envFile: false,
  envPrefix: 'PAYTAKT_PREVIEW_ONLY_',
  build: {outDir: '.firebase/paytakt-preview', emptyOutDir: true},
  plugins: [{
    name: 'paytakt-private-preview',
    enforce: 'pre',
    async load(id) {
      if (id.endsWith('/src/web/design.ts')) {
        return `export const webRevision = Number(document.documentElement.dataset.review?.slice(1)) || 0
          export const webLayout = webRevision>=11`
      }
      if (id.endsWith('/src/lib/firebase.ts')) {
        replaced.add('firebase')
        return readFile(new URL('./client.ts', import.meta.url), 'utf8')
      }
      if (id.endsWith('/src/components/AuthScreen.tsx')) {
        replaced.add('signin')
        return `export function AuthScreen() {
          return <div className="loading-screen"><p>Тест PayTakt · A1</p>
            <button className="btn btn-primary" onClick={()=>location.reload()}>Повернутися до тесту</button>
          </div>
        }`
      }
    },
    transform(source, id) {
      // Only the fixed glass surface gets the preview optics. Keep the original
      // backdrop filter chain, preferences and moving lens in the application.
      if (id.endsWith('/src/components/OpticalGlass.tsx')) {
        const panel = replaceOnce(source, 'setMap(makeGlassDisplacementMap(',
          'setMap(b17 && dock && reflectiveRim ? panelMap(width,height,strength) : makeGlassDisplacementMap(')
        return `import {panelMap, PanelReflection} from '../../scripts/web-preview/b17/PanelReflection'
          const b17 = document.documentElement.dataset.review==='b17'
          ` + replaceOnce(panel, '{dock&&<span className="pt-dock-sheen"/>}',
            '{dock&&<span className="pt-dock-sheen"/>}{b17 && dock && reflectiveRim && !map && <PanelReflection/>}')
      }
      if (id.endsWith(entry)) {
        replaced.add('entry')
        const main = replaceOnce(source, "import {initWebPwa} from './lib/webPwa'",
          "import {openPreview} from './lib/firebase'")
        return replaceOnce(main, 'initWebPwa()', 'openPreview().then(() => {') + '\n})\n'
      }
      if (id.endsWith('/src/App.tsx')) {
        replaced.add('banner')
        return review(replaceOnce(source, banner, banner + `
          <div className="demo-banner" role="note">
            {b11 ? <span><strong>Тест B1.{reviewId.slice(-1)}</strong> · Лише вигадані дані до перезапуску сервера</span> :
              <span><strong>Тест A1</strong> · Використовуй лише вигадані дані. Після перезапуску сервера зміни зникнуть.</span>}
          </div>`), id, replaceOnce)
      }
      if (id.endsWith('/src/lib/nbuRates.ts')) {
        return replaceOnce(source, 'const fetcher=options?.fetcher??fetch',
          'if (!options?.fetcher) return cached; const fetcher=options.fetcher')
      }
      if (id.endsWith('/src/styles.css')) {
        return source.replace(/^@import url\('https:\/\/fonts\.googleapis\.com\/[^']+'\);/m, '')
      }
      if (id.includes('/src/')) return review(source, id, replaceOnce)
    },
    buildEnd(err) {
      if (!err && replaced.size !== 4) throw Error('Preview isolation failed')
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const titled = replaceOnce(html, '<title>PayTakt', '<title>Тест A1 · PayTakt')
        return replaceOnce(titled, entry, '/scripts/web-preview/entry.ts')
      },
    },
  }],
})
