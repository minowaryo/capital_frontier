// Contact sheet: all images from scripts/images.json side by side, cropped the way the game
// shows them, for the acceptance check in docs/design/art-direction.md §7.
//
// Usage: node scripts/contact-sheet.mjs   -> logs/contact-sheet/index.html and contact-sheet.png
//        node scripts/contact-sheet.mjs --kind person   -> only that kind: index-person.html and contact-sheet-person.png
// Uses a headless Chrome / Edge for the PNG; no dependencies.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import manifest from './images.json' with { type: 'json' }

const OUT = join('logs', 'contact-sheet')
const CROP = { nation: '21 / 8', title: '21 / 8', omen: '3 / 2', town: '21 / 8', protagonist: '21 / 8', life: '4 / 3', person: '1 / 1' }
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// --kind <kind>: a sheet of one kind only (e.g. the portraits, to choose a style).
const kindArg = process.argv.includes('--kind') ? process.argv[process.argv.indexOf('--kind') + 1] : null
const suffix = kindArg ? `-${kindArg}` : ''

const tiles = manifest.images
  .filter((img) => !kindArg || img.kind === kindArg)
  .map((img) => {
    const file = resolve('public', 'images', img.file)
    const body = existsSync(file)
      ? `<img src="${pathToFileURL(file).href}" alt="${esc(img.alt)}" style="aspect-ratio:${CROP[img.kind] ?? '3 / 2'}">`
      : `<div class="missing" style="aspect-ratio:${CROP[img.kind] ?? '3 / 2'}">未生成</div>`
    return `<figure>${body}<figcaption><b>${esc(img.id)}</b> <span>${esc(img.kind)}</span><br>${esc(img.alt)}</figcaption></figure>`
  })
  .join('\n')

// Candidates from `gen-images.mjs --candidates`, shown under the adopted images for choosing.
const CAND = resolve('logs', 'image-candidates')
const kindOf = (f) => manifest.images.find((i) => i.id === f.replace(/-\d+\.webp$/, ''))?.kind
const candFiles = existsSync(CAND)
  ? readdirSync(CAND)
      .filter((f) => f.endsWith('.webp') && (!kindArg || kindOf(f) === kindArg))
      .sort()
  : []
const candTiles = candFiles
  .map((f) => {
    const id = f.replace(/-\d+\.webp$/, '')
    const kind = manifest.images.find((i) => i.id === id)?.kind
    return `<figure><img src="${pathToFileURL(join(CAND, f)).href}" alt="" style="aspect-ratio:${CROP[kind] ?? '3 / 2'}"><figcaption><b>${esc(f)}</b> <span>候補</span></figcaption></figure>`
  })
  .join('\n')

const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>contact sheet</title>
<style>
  body { margin: 24px; font: 13px system-ui, 'Yu Gothic UI', 'Hiragino Sans', sans-serif; background: #f3f1ec; color: #1c2229; }
  h1 { font-size: 18px; margin: 0 0 16px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
  figure { margin: 0; background: #fff; border-radius: 8px; overflow: hidden; }
  img, .missing { display: block; width: 100%; object-fit: cover; object-position: 50% 53%; }
  .missing { display: grid; place-items: center; background: #e3dfd7; color: #5c6672; }
  figcaption { padding: 6px 8px; } figcaption span { color: #5c6672; }
</style>
<h1>CAPITAL FRONTIER 画像一覧（${manifest.model} / ${manifest.size} / ${manifest.quality}）— 画面と同じ比率で切り取り</h1>
<div class="grid">${tiles}</div>
${candTiles ? `<h1>候補（npm run images -- --pick &lt;id&gt; &lt;番号&gt; で採用）</h1><div class="grid">${candTiles}</div>` : ''}</html>`

mkdirSync(OUT, { recursive: true })
const htmlPath = resolve(OUT, `index${suffix}.html`)
writeFileSync(htmlPath, html)
console.log(`saved ${htmlPath}`)

const browser = BROWSERS.find((p) => existsSync(p))
if (!browser) {
  console.log('Chrome / Edge not found: open the HTML instead')
  process.exit(0)
}
const rows = Math.ceil(manifest.images.length / 4) + Math.ceil(candFiles.length / 4) + (candFiles.length ? 1 : 0)
const png = resolve(OUT, `contact-sheet${suffix}.png`)
const r = spawnSync(
  browser,
  ['--headless=new', '--hide-scrollbars', `--screenshot=${png}`, `--window-size=1600,${120 + rows * 300}`, pathToFileURL(htmlPath).href],
  { stdio: 'ignore', timeout: 60000 },
)
console.log(r.status === 0 && existsSync(png) ? `saved ${png}` : 'screenshot failed: open the HTML instead')
