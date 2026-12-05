// Static checks for the UI rules in docs/design/ui-guidelines.md (§2, §6, §8, §9).
// Usage: node scripts/check-ui.mjs   (exit code 1 when a rule is broken)
//
// Checks:
//  1. CSS outside src/ui/tokens.css has no raw colours (#hex, rgb(), hsl(), oklch(), named colours).
//  2. CSS font-size uses var(--fs-*) tokens (no px / rem / em literals).
//  3. TSX has no inline style except CSS custom properties via cssVar().
//  4. Every <img> has a non-empty alt.
//  5. Images in public/images/ are WebP and at most 400 KB; images referenced from TSX exist
//     or the component provides a fallback (SceneImage).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')
const TOKENS = join(SRC, 'ui', 'tokens.css')
const IMAGES = join(ROOT, 'public', 'images')
const MAX_IMAGE_BYTES = 400 * 1024

const NAMED_COLOURS = ['red', 'green', 'blue', 'black', 'white', 'gray', 'grey', 'orange', 'yellow', 'purple', 'pink', 'brown']

const problems = []
const report = (file, line, rule, text) => problems.push(`${relative(ROOT, file)}:${line}  [${rule}] ${text.trim()}`)

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

/** Strip /* *\/ comments but keep line numbers. */
function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

function checkCss(file) {
  const lines = stripCssComments(readFileSync(file, 'utf8')).split('\n')
  const isTokens = file === TOKENS
  lines.forEach((line, i) => {
    const n = i + 1
    if (!isTokens) {
      if (/#[0-9a-fA-F]{3,8}\b/.test(line)) report(file, n, 'raw-colour', line)
      if (/\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/.test(line)) report(file, n, 'raw-colour', line)
      const decl = line.match(/^\s*(color|background(-color)?|border(-\w+)?-?color|fill|stroke|outline-color)\s*:\s*([^;]+)/)
      if (decl) {
        const value = decl[4].toLowerCase()
        if (NAMED_COLOURS.some((c) => new RegExp(`(^|\\s)${c}(\\s|$)`).test(value))) report(file, n, 'raw-colour', line)
      }
      const fs = line.match(/font-size\s*:\s*([^;]+)/)
      if (fs && !/^var\(--fs-[a-z0-9]+\)\s*$/.test(fs[1].trim()) && fs[1].trim() !== 'inherit') {
        report(file, n, 'font-size-token', line)
      }
    }
  })
}

function checkTsx(file) {
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')
  lines.forEach((line, i) => {
    const n = i + 1
    const style = line.match(/\bstyle=\{([^}]*)/)
    if (style && !/^\s*cssVar\(/.test(style[1])) report(file, n, 'inline-style', line)
  })
  // <img ...> may span lines: scan tag by tag.
  for (const m of text.matchAll(/<img\b[\s\S]*?\/?>/g)) {
    const n = text.slice(0, m.index).split('\n').length
    const alt = m[0].match(/\balt=(?:"([^"]*)"|\{([^}]*)\})/)
    if (!alt || (alt[1] !== undefined && alt[1].trim() === '')) report(file, n, 'img-alt', m[0].split('\n')[0])
  }
  for (const m of text.matchAll(/['"`]\/images\/([^'"`$]+)['"`]/g)) {
    const n = text.slice(0, m.index).split('\n').length
    const usesFallback = /SceneImage/.test(text)
    if (!existsSync(join(IMAGES, m[1])) && !usesFallback) report(file, n, 'image-missing', m[0])
  }
}

function checkImages() {
  if (!existsSync(IMAGES)) return
  for (const file of walk(IMAGES)) {
    if (!file.endsWith('.webp')) report(file, 0, 'image-format', 'use WebP')
    const size = statSync(file).size
    if (size > MAX_IMAGE_BYTES) report(file, 0, 'image-size', `${Math.round(size / 1024)} KB > 400 KB`)
  }
}

for (const file of walk(SRC)) {
  if (file.endsWith('.css')) checkCss(file)
  if (file.endsWith('.tsx')) checkTsx(file)
}
checkImages()

if (problems.length > 0) {
  console.error(`check:ui found ${problems.length} problem(s) (rules: docs/design/ui-guidelines.md)`)
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}
console.log('check:ui passed')
