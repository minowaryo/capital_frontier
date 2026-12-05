// Generate the game's scene images with the OpenAI image API (ADR-0003).
//
// Usage:
//   node scripts/gen-images.mjs                 dry run: shows what would be generated, calls nothing
//   node scripts/gen-images.mjs --run           generate missing images (billed)
//   node scripts/gen-images.mjs --run --only nation-novaria   one image (or a comma-separated list, max 4)
//   node scripts/gen-images.mjs --run --force --only title    regenerate an existing image
//   node scripts/gen-images.mjs --usage                         tokens used so far and an estimated cost
//
// Guards (ADR-0003, docs/design/ui-guidelines.md §6):
//   - dry run by default; --run is required to call the API
//   - at most 4 images per run and 40 generated images in total (user decision 2026-12-05, PLAN.md) (counted from logs/image-gen.jsonl)
//   - existing files are skipped unless --force
//   - the key is read from .env (OPENAI_API_KEY) and never printed or logged; prompts are not logged
// No dependencies: uses Node's built-in fetch.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_PER_RUN = 4
const MAX_TOTAL = 40
const OUT_DIR = join('public', 'images')
const LOG = join('logs', 'image-gen.jsonl')
const MAX_BYTES = 400 * 1024

const args = process.argv.slice(2)
const run = args.includes('--run')
const force = args.includes('--force')
const usage = args.includes('--usage')
const onlyIndex = args.indexOf('--only')
// --only accepts one id or a comma-separated list (e.g. --only event-ai_boom,event-rate_hike)
const only = onlyIndex >= 0 ? (args[onlyIndex + 1] ?? '').split(',').filter(Boolean) : null

const manifest = JSON.parse(readFileSync(join('scripts', 'images.json'), 'utf8'))

function readKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY.trim()
  if (!existsSync('.env')) return ''
  const line = readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith('OPENAI_API_KEY='))
  return (line ?? '').slice('OPENAI_API_KEY='.length).trim().replace(/^["']|["']$/g, '')
}

function generatedSoFar() {
  if (!existsSync(LOG)) return 0
  return readFileSync(LOG, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((e) => e.status === 'ok').length
}

function log(entry) {
  mkdirSync('logs', { recursive: true })
  appendFileSync(LOG, `${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`)
}

/** Three layers (docs/design/art-direction.md §6): base for all, the kind's rules, then the image itself. */
function buildPrompt(item) {
  const kind = manifest.kinds[item.kind]
  if (!kind) throw new Error(`${item.id}: unknown kind "${item.kind}" (scripts/images.json kinds)`)
  return `${manifest.base}\n\n${kind}\n\n${item.prompt}`
}

async function generate(key, item) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: manifest.model,
      prompt: buildPrompt(item),
      size: manifest.size,
      quality: manifest.quality,
      output_format: manifest.format,
      output_compression: manifest.compression,
      n: 1,
    }),
  })
  const body = await res.json()
  if (!res.ok) {
    const message = body?.error?.message ?? `HTTP ${res.status}`
    log({ id: item.id, model: manifest.model, status: 'error', http: res.status, error: body?.error?.code ?? null })
    throw new Error(`${item.id}: ${message}`)
  }
  const bytes = Buffer.from(body.data[0].b64_json, 'base64')
  writeFileSync(join(OUT_DIR, item.file), bytes)
  log({
    id: item.id,
    model: manifest.model,
    size: manifest.size,
    quality: manifest.quality,
    status: 'ok',
    bytes: bytes.length,
    usage: body.usage ?? null,
  })
  return bytes.length
}

/** Token usage and an estimated cost from logs/image-gen.jsonl (prices in scripts/images.json). */
function printUsage() {
  const rows = existsSync(LOG)
    ? readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.status === 'ok')
    : []
  const p = manifest.price
  let input = 0
  let output = 0
  for (const r of rows) {
    input += r.usage?.input_tokens ?? 0
    output += r.usage?.output_tokens ?? 0
  }
  const usd = (input * p.textInputPerM + output * p.imageOutputPerM) / 1e6
  const perImage = rows.length > 0 ? usd / rows.length : 0
  console.log(`generated images: ${rows.length}/${MAX_TOTAL}`)
  console.log(`tokens: input ${input}, image output ${output}`)
  console.log(`estimated cost: $${usd.toFixed(3)} (about ${Math.round(usd * p.usdJpy)} yen at ${p.usdJpy} yen/USD)`)
  console.log(`per image: $${perImage.toFixed(3)}; all ${MAX_TOTAL} images: about $${(perImage * MAX_TOTAL).toFixed(2)}`)
  console.log(`note: ${p.note}`)
}

async function main() {
  if (usage) return printUsage()
  for (const i of manifest.images) buildPrompt(i) // fail early on a missing kind, even in a dry run
  const targets = manifest.images.filter((i) => (only ? only.includes(i.id) : true))
  if (targets.length === 0 || (only && targets.length !== only.length)) throw new Error(`unknown image id in --only ${only}`)
  const todo = targets.filter((i) => force || !existsSync(join(OUT_DIR, i.file)))
  const skipped = targets.filter((i) => !todo.includes(i))
  const done = generatedSoFar()
  const allowed = Math.max(0, Math.min(MAX_PER_RUN, MAX_TOTAL - done))

  console.log(`model ${manifest.model}, ${manifest.size}, quality ${manifest.quality}, ${manifest.format}`)
  console.log(`generated so far: ${done}/${MAX_TOTAL}. this run: up to ${allowed} (limit ${MAX_PER_RUN} per run)`)
  for (const i of skipped) console.log(`  skip     ${i.file} (exists; use --force to regenerate)`)
  for (const [n, i] of todo.entries()) console.log(`  ${n < allowed ? 'generate' : 'over-cap'} ${i.file}`)

  if (!run) {
    console.log('dry run: nothing was called. Add --run to generate (billed).')
    return
  }
  if (todo.length > allowed) {
    throw new Error(`refusing: ${todo.length} image(s) requested but only ${allowed} allowed. Narrow with --only.`)
  }
  const key = readKey()
  if (!key) throw new Error('OPENAI_API_KEY is not set in the environment or .env')
  mkdirSync(OUT_DIR, { recursive: true })
  for (const item of todo) {
    const size = await generate(key, item)
    const warn = size > MAX_BYTES ? '  (over 400 KB: lower "compression" in scripts/images.json)' : ''
    console.log(`  saved ${join(OUT_DIR, item.file)} ${Math.round(size / 1024)} KB${warn}`)
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
