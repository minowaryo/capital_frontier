// Generate the game's scene images with the OpenAI image API (ADR-0003).
//
// Usage:
//   node scripts/gen-images.mjs                 dry run: shows what would be generated, calls nothing
//   node scripts/gen-images.mjs --run           generate missing images (billed)
//   node scripts/gen-images.mjs --run --only nation-novaria   one image (or a comma-separated list, max 4)
//   node scripts/gen-images.mjs --run --force --only title    regenerate an existing image
//   node scripts/gen-images.mjs --run --only title --candidates 3
//        3 candidates of one image into logs/image-candidates/ (not used by the game)
//   node scripts/gen-images.mjs --pick title 2  adopt candidate 2 as public/images/title.webp (free)
//   node scripts/gen-images.mjs --usage         tokens used so far, estimated cost and budget left
//
// Guards (ADR-0003, docs/design/ui-guidelines.md §6):
//   - dry run by default; --run is required to call the API
//   - at most 4 images per run (candidates count one each)
//   - a spending cap in yen (scripts/images.json price.budgetJpy; user decision 2026-12-05, PLAN.md):
//     the estimated cost so far plus this run must stay within it; a warning past price.warnRatio
//   - existing files are skipped unless --force
//   - the key is read from .env (OPENAI_API_KEY) and never printed or logged; prompts are not logged
// An image may set its own "quality" (e.g. "high" for the main screens); otherwise the manifest's is used.
// An image may set its own "size" too (portraits are square: "1024x1024").
// No dependencies: uses Node's built-in fetch.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_PER_RUN = 4
const MAX_CANDIDATES = 3
const OUT_DIR = join('public', 'images')
const CAND_DIR = join('logs', 'image-candidates')
const LOG = join('logs', 'image-gen.jsonl')
const MAX_BYTES = 400 * 1024

const args = process.argv.slice(2)
const run = args.includes('--run')
const force = args.includes('--force')
const usage = args.includes('--usage')
const argAfter = (flag) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}
// --only accepts one id or a comma-separated list (e.g. --only omen-finance,omen-tech)
const only = argAfter('--only') !== undefined ? argAfter('--only').split(',').filter(Boolean) : null
const candidates = argAfter('--candidates') !== undefined ? Number(argAfter('--candidates')) : 0
const pickIndex = args.indexOf('--pick')

const manifest = JSON.parse(readFileSync(join('scripts', 'images.json'), 'utf8'))

function readKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY.trim()
  if (!existsSync('.env')) return ''
  const line = readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith('OPENAI_API_KEY='))
  return (line ?? '').slice('OPENAI_API_KEY='.length).trim().replace(/^["']|["']$/g, '')
}

/** Successful generations so far, from logs/image-gen.jsonl. */
function okRows() {
  if (!existsSync(LOG)) return []
  return readFileSync(LOG, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((e) => e.status === 'ok')
}

/** Estimated spending from token usage (prices in scripts/images.json). */
function spending() {
  const p = manifest.price
  const rows = okRows()
  let input = 0
  let output = 0
  for (const r of rows) {
    input += r.usage?.input_tokens ?? 0
    output += r.usage?.output_tokens ?? 0
  }
  const usd = (input * p.textInputPerM + output * p.imageOutputPerM) / 1e6
  const perImageUsd = rows.length > 0 ? usd / rows.length : p.fallbackUsdPerImage
  return { count: rows.length, input, output, usd, yen: usd * p.usdJpy, perImageYen: perImageUsd * p.usdJpy }
}

function warnIfNearBudget(yen) {
  const p = manifest.price
  if (yen >= p.budgetJpy * p.warnRatio) {
    console.log(
      `WARNING: about ${Math.round(yen)} yen is over ${Math.round(p.warnRatio * 100)}% of the ${p.budgetJpy} yen budget. Tell the user; only they can raise price.budgetJpy.`,
    )
  }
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

/** The adopted image another image is drawn from (same composition), or null. */
function referenceFile(item) {
  if (!item.reference) return null
  const ref = manifest.images.find((i) => i.id === item.reference)
  if (!ref) throw new Error(`${item.id}: unknown reference "${item.reference}"`)
  return join(OUT_DIR, ref.file)
}

function request(key, item, quality) {
  const fields = {
    model: manifest.model,
    prompt: buildPrompt(item),
    size: item.size ?? manifest.size,
    quality,
    output_format: manifest.format,
    output_compression: manifest.compression,
    n: 1,
  }
  const ref = referenceFile(item)
  if (!ref) {
    return fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    })
  }
  // With a reference: the edits endpoint, so the new image keeps the reference's composition.
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, String(v))
  form.append('image', new Blob([readFileSync(ref)], { type: 'image/webp' }), 'reference.webp')
  return fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form })
}

async function generate(key, item, outFile) {
  const quality = item.quality ?? manifest.quality
  const res = await request(key, item, quality)
  const body = await res.json()
  if (!res.ok) {
    const message = body?.error?.message ?? `HTTP ${res.status}`
    log({ id: item.id, model: manifest.model, status: 'error', http: res.status, error: body?.error?.code ?? null })
    throw new Error(`${item.id}: ${message}`)
  }
  const bytes = Buffer.from(body.data[0].b64_json, 'base64')
  writeFileSync(outFile, bytes)
  log({
    id: item.id,
    model: manifest.model,
    size: item.size ?? manifest.size,
    quality,
    status: 'ok',
    bytes: bytes.length,
    usage: body.usage ?? null,
  })
  return bytes.length
}

function printUsage() {
  const p = manifest.price
  const sp = spending()
  console.log(`generated images: ${sp.count} (candidates included)`)
  console.log(`tokens: input ${sp.input}, image output ${sp.output}`)
  console.log(`estimated cost: $${sp.usd.toFixed(3)} (about ${Math.round(sp.yen)} yen at ${p.usdJpy} yen/USD)`)
  console.log(
    `budget: about ${Math.round(sp.yen)} / ${p.budgetJpy} yen used; about ${Math.round(sp.perImageYen)} yen per image (medium), so about ${Math.floor((p.budgetJpy - sp.yen) / sp.perImageYen)} more`,
  )
  warnIfNearBudget(sp.yen)
  console.log(`note: ${p.note}`)
}

function pick() {
  const id = args[pickIndex + 1]
  const n = Number(args[pickIndex + 2])
  const item = manifest.images.find((i) => i.id === id)
  if (!item) throw new Error(`unknown image id "${id}"`)
  const from = join(CAND_DIR, `${id}-${n}.webp`)
  if (!existsSync(from)) throw new Error(`no candidate ${from}`)
  copyFileSync(from, join(OUT_DIR, item.file))
  console.log(`adopted ${from} as ${join(OUT_DIR, item.file)}`)
}

async function main() {
  if (usage) return printUsage()
  if (pickIndex >= 0) return pick()
  for (const i of manifest.images) buildPrompt(i) // fail early on a missing kind, even in a dry run
  const targets = manifest.images.filter((i) => (only ? only.includes(i.id) : true))
  if (targets.length === 0 || (only && targets.length !== only.length)) throw new Error(`unknown image id in --only ${only}`)
  if (candidates) {
    if (!Number.isInteger(candidates) || candidates < 2 || candidates > MAX_CANDIDATES) {
      throw new Error(`--candidates must be 2..${MAX_CANDIDATES}`)
    }
    if (targets.length !== 1) throw new Error('--candidates needs exactly one id in --only')
  }
  // Jobs: [item, output file]. Candidates go to logs/ and never overwrite the game's image.
  const jobs = candidates
    ? Array.from({ length: candidates }, (_, k) => [targets[0], join(CAND_DIR, `${targets[0].id}-${k + 1}.webp`)])
    : targets.filter((i) => force || !existsSync(join(OUT_DIR, i.file))).map((i) => [i, join(OUT_DIR, i.file)])
  const skipped = candidates ? [] : targets.filter((i) => !jobs.some(([j]) => j === i))
  const sp = spending()
  const budgetLeft = manifest.price.budgetJpy - sp.yen
  const allowed = Math.max(0, Math.min(MAX_PER_RUN, Math.floor(budgetLeft / sp.perImageYen)))

  console.log(`model ${manifest.model}, ${manifest.size}, quality ${manifest.quality} (unless set per image), ${manifest.format}`)
  console.log(
    `spent so far: about ${Math.round(sp.yen)} / ${manifest.price.budgetJpy} yen (${sp.count} images). this run: up to ${allowed} (limit ${MAX_PER_RUN} per run, about ${Math.round(sp.perImageYen)} yen each at medium)`,
  )
  warnIfNearBudget(sp.yen)
  for (const i of skipped) console.log(`  skip     ${i.file} (exists; use --force to regenerate)`)
  for (const [n, [i, file]] of jobs.entries()) {
    console.log(`  ${n < allowed ? 'generate' : 'over-cap'} ${file}${i.quality ? ` (quality ${i.quality})` : ''}`)
  }

  if (!run) {
    console.log('dry run: nothing was called. Add --run to generate (billed).')
    return
  }
  if (jobs.length > allowed) {
    throw new Error(`refusing: ${jobs.length} image(s) requested but only ${allowed} allowed. Narrow with --only.`)
  }
  for (const [item] of jobs) {
    const ref = referenceFile(item)
    if (ref && !existsSync(ref)) throw new Error(`${item.id}: make and adopt its reference first (${ref})`)
  }
  const key = readKey()
  if (!key) throw new Error('OPENAI_API_KEY is not set in the environment or .env')
  mkdirSync(OUT_DIR, { recursive: true })
  mkdirSync(CAND_DIR, { recursive: true })
  for (const [item, file] of jobs) {
    const size = await generate(key, item, file)
    const warn = size > MAX_BYTES ? '  (over 400 KB: lower "compression" in scripts/images.json)' : ''
    console.log(`  saved ${file} ${Math.round(size / 1024)} KB${warn}`)
  }
  warnIfNearBudget(spending().yen)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
