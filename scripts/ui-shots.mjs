// Take screenshots of the four key scenes (intro, early play, late play, result)
// at desktop and mobile widths, for the UI review in docs/design/ui-guidelines.md §9.
//
// Usage: node scripts/ui-shots.mjs [url] [label]
//   url   defaults to http://localhost:5173/ (start `npm run dev` first)
//   label output folder name under logs/ui-shots/ (default: timestamp)
//   A fixed life: add ?seed=<seed> to the url (e.g. http://127.0.0.1:4193/?seed=shot17 opens with a
//   new-station omen, so the planned site and the opening are shot).
//
// Drives a headless Chrome / Edge through the DevTools protocol with Node's built-in
// WebSocket, so it adds no dependencies. Works on Windows and macOS.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const url = process.argv[2] ?? 'http://localhost:5173/'
const label = process.argv[3] ?? new Date().toISOString().replace(/[:.]/g, '-')
const outDir = join('logs', 'ui-shots', label)
const PORT = 9333

const VIEWPORTS = [
  { name: 'pc', width: 1280, height: 900, mobile: false },
  { name: 'sp', width: 390, height: 844, mobile: true },
]

const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
]

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function findBrowser() {
  const found = BROWSERS.find((p) => existsSync(p))
  if (!found) throw new Error('Chrome or Edge not found')
  return found
}

async function waitForDebugger() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (res.ok) return
    } catch {
      // not up yet
    }
    await wait(200)
  }
  throw new Error('browser did not start')
}

/** Minimal DevTools protocol client over one page target. */
async function connect() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })
  const target = await res.json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })
  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    }
    // Page errors (a blank screenshot usually means the app threw while rendering).
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails
      console.error(`PAGE ERROR: ${d.exception?.description ?? d.text}`.split('\n').slice(0, 4).join('\n'))
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      id += 1
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { send, close: () => ws.close() }
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  return r.result.value
}

/** Click the first enabled button whose text contains the label. Returns true when clicked. */
function click(cdp, text) {
  return evaluate(
    cdp,
    `(() => {
      const b = [...document.querySelectorAll('button')].find((x) => !x.disabled && x.textContent.includes(${JSON.stringify(text)}))
      if (!b) return false
      b.click()
      return true
    })()`,
  )
}

/** Click the enabled button with this aria-label (icon buttons such as the plan's − / +). */
function clickLabel(cdp, label) {
  return evaluate(
    cdp,
    `(() => {
      const b = document.querySelector('button[aria-label=${JSON.stringify(label)}]:not(:disabled)')
      if (!b) return false
      b.click()
      return true
    })()`,
  )
}

/** Switch the acting column's tab (ActTabs): 株 / 持ちもの / 人生の行動 / 時間と仕事. */
function clickTab(cdp, name) {
  return evaluate(
    cdp,
    `(() => {
      const t = [...document.querySelectorAll('[role="tab"]')].find((x) => x.firstElementChild?.textContent === ${JSON.stringify(name)})
      if (!t) return false
      t.click()
      return true
    })()`,
  )
}

/** Select the first town tile of this district that the player does not own yet (aria-label 「商店街 2行3列」). */
function pickTile(cdp, district) {
  return evaluate(
    cdp,
    `(() => {
      const c = [...document.querySelectorAll('[role="gridcell"]')].find((x) => {
        const label = x.getAttribute('aria-label') ?? ''
        return label.startsWith(${JSON.stringify(district)} + ' ') && !label.includes('・')
      })
      if (!c) return false
      c.click()
      return true
    })()`,
  )
}

/**
 * Buy a shopping-street tile and open the first affordable shop on it (rules §16.5.1), then move 2 hours
 * from work to it. Returns true when a shop opened.
 */
async function openShop(cdp) {
  await wait(200)
  await clickTab(cdp, '町')
  const bought = (await pickTile(cdp, '商店街')) && (await click(cdp, 'で買う'))
  if (!bought) {
    await clickTab(cdp, '蓄え')
    return false
  }
  await wait(200)
  await evaluate(cdp, `document.querySelectorAll('details').forEach((d) => { d.open = true })`)
  const opened = await click(cdp, '開く')
  if (!opened) {
    await clickTab(cdp, '蓄え')
    return false
  }
  await clickTab(cdp, '時間と仕事')
  for (const label of ['仕事を1時間減らす', '仕事を1時間減らす', 'お店を1時間増やす', 'お店を1時間増やす']) {
    await clickLabel(cdp, label)
    await wait(100)
  }
  await clickTab(cdp, '蓄え')
  return true
}

/** Bring the tabs under the status bar (on one column they sit below the news and the result). */
function scrollToTabs(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const t = document.querySelector('[role="tablist"]')
      const bar = document.querySelector('header')
      if (t) window.scrollTo(0, t.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 8)
    })()`,
  )
}

/** First view: exactly what the player sees without scrolling (fixed bars in place). */
async function viewShot(cdp, vp, scene) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  const file = join(outDir, `${vp.name}-${scene}-view.png`)
  writeFileSync(file, Buffer.from(data, 'base64'))
  console.log(`saved ${file} (${vp.width}x${vp.height})`)
}

/** Full page. Fixed bars appear where the first viewport ends; judge them on the view shot. */
/**
 * Advance one turn. If a life decision dialog is open (0.02: DECISION_PENDING blocks advancing),
 * pick its first enabled option first so the run can reach the result screen.
 */
/** Dialog kinds already shot, per viewport: `${vp}-${kind}`. */
const dialogShot = new Set()

/** Which dialog is open: a meeting of three people (rules §19), a town event's end (§16.6) or another decision. */
function dialogKind(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const d = document.querySelector('[role="dialog"]')
      if (!d) return null
      if (d.textContent.includes('交際する')) return 'meet'
      if (d.textContent.includes('町の出来事')) return 'town-event'
      return 'decision'
    })()`,
  )
}

/**
 * Close every open dialog (a decision, then a town event may follow), recording each kind once per viewport,
 * by picking its first enabled button.
 */
async function settleDialog(cdp, vp) {
  for (let i = 0; i < 4; i++) {
    const kind = await dialogKind(cdp)
    if (!kind) return
    if (vp && !dialogShot.has(`${vp.name}-${kind}`)) {
      dialogShot.add(`${vp.name}-${kind}`)
      await wait(400)
      await viewShot(cdp, vp, `5-${kind}`)
    }
    await evaluate(cdp, `document.querySelector('[role="dialog"] button:not(:disabled)')?.click()`)
    await wait(300)
  }
}

async function advance(cdp, vp) {
  await settleDialog(cdp, vp)
  // Matches both 「3年進める（◯歳へ）」 and the last turn's 「最後の3年を進める（80歳へ）」.
  await click(cdp, '進める')
  await wait(200)
  await settleDialog(cdp, vp)
}

async function shot(cdp, vp, scene) {
  await wait(400)
  await viewShot(cdp, vp, scene)
  const { cssContentSize } = await cdp.send('Page.getLayoutMetrics')
  const height = Math.ceil(Math.max(vp.height, cssContentSize.height))
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: vp.width, height, scale: 1 },
  })
  const file = join(outDir, `${vp.name}-${scene}.png`)
  writeFileSync(file, Buffer.from(data, 'base64'))
  console.log(`saved ${file} (${vp.width}x${height})`)
}

async function run(cdp, vp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width,
    height: vp.height,
    deviceScaleFactor: 1,
    mobile: vp.mobile,
  })
  await cdp.send('Page.navigate', { url })
  await wait(2500)
  await shot(cdp, vp, '1-intro')

  await click(cdp, '人生を始める')
  await wait(500)
  // Life actions (rules §15.11): look for a partner and take a checkup, so their lines show up.
  await clickTab(cdp, '人生の行動')
  await click(cdp, '探す')
  await click(cdp, '受ける')
  // The 「ポン」 popup right after a choice (P3-6).
  await wait(300)
  await viewShot(cdp, vp, '1-pon')
  await clickTab(cdp, '蓄え')
  // Set a policy (rules §18) so holdings and valuations show up: 30% technology, 20% consumer.
  for (const label of ['テクノロジーを10%増やす', 'テクノロジーを10%増やす', 'テクノロジーを10%増やす', '生活消費を10%増やす', '生活消費を10%増やす']) {
    await clickLabel(cdp, label)
    await wait(50)
  }
  await scrollToTabs(cdp)
  await wait(200)
  await viewShot(cdp, vp, '2-policy-draft')
  await click(cdp, 'この方針にする')
  await advance(cdp, vp)
  await wait(300)
  // Shots of the play screen should show the screen, not a dialog on top (Fable confirm C-1).
  await settleDialog(cdp, vp)
  await evaluate(cdp, 'window.scrollTo(0, 0)')
  await shot(cdp, vp, '2-play-early')
  // The other tabs as the player sees them after a click; the 「この選択で」 pop-up (shot above) goes away on a key.
  await evaluate(cdp, `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`)
  for (const [name, scene] of [['町', '2-tab-town'], ['持ちもの', '2-tab-assets'], ['人生の行動', '2-tab-life'], ['時間と仕事', '2-tab-time']]) {
    await clickTab(cdp, name)
    // On one column the tabs sit below the news and the result: bring them under the status bar.
    await scrollToTabs(cdp)
    await wait(300)
    await viewShot(cdp, vp, scene)
    // While the new station's omen is out, press its planned site and show the tile's note (rules §16.6, §20.2.3).
    if (name === '町') {
      const site = await evaluate(
        cdp,
        `(() => {
          const c = document.querySelector('[aria-label*="新駅の予定地"]')
          if (!c) return false
          c.click()
          return true
        })()`,
      )
      if (site) {
        await wait(200)
        await evaluate(cdp, `document.querySelector('[class*="townDetail"]')?.scrollIntoView({ block: 'center' })`)
        await wait(300)
        await viewShot(cdp, vp, '2-site-detail')
      }
    }
  }
  await clickTab(cdp, '蓄え')

  // Open a shop as soon as one is affordable, so the shop line shows in later reports.
  let shopOpen = false
  let tileBought = false
  let townEventShot = false
  let siteShot = false
  let offerShot = false
  for (let i = 0; i < 9; i++) {
    await advance(cdp, vp)
    // The first turn a town event changed tiles: the whole page, with the glowing tiles and the 「町」 row (rules §16.6).
    // The rival's buy-out offer (rules §20.2.3) sits at the top of the town tab when it comes.
    if (!offerShot) {
      await clickTab(cdp, '町')
      offerShot = await evaluate(cdp, `!!document.querySelector('[aria-label="買収の話"]')`)
      if (offerShot) {
        await scrollToTabs(cdp)
        await wait(300)
        await viewShot(cdp, vp, '3-offer')
      }
      await clickTab(cdp, '蓄え')
    }
    if (!siteShot) {
      await clickTab(cdp, '町')
      siteShot = await evaluate(cdp, `!!document.querySelector('[aria-label*="新駅の予定地"]')`)
      if (siteShot) {
        await scrollToTabs(cdp)
        await wait(300)
        await viewShot(cdp, vp, '3-station-site')
      }
      await clickTab(cdp, '蓄え')
    }
    if (!townEventShot) {
      await clickTab(cdp, '町')
      townEventShot = await evaluate(
        cdp,
        `[...document.querySelectorAll('[class*="pillarName"]')].some((x) => x.textContent === '町')`,
      )
      if (townEventShot) {
        await evaluate(cdp, 'window.scrollTo(0, 0)')
        await shot(cdp, vp, '3-town-event')
      }
      await clickTab(cdp, '蓄え')
    }
    if (!shopOpen) {
      shopOpen = await openShop(cdp)
      if (shopOpen) {
        await clickTab(cdp, '町')
        await scrollToTabs(cdp)
        await wait(300)
        await viewShot(cdp, vp, '3-shop')
        await clickTab(cdp, '蓄え')
      }
    }
    // Buy a residential tile in town as soon as one is affordable, and live there (rules §16).
    if (!tileBought) {
      await clickTab(cdp, '町')
      tileBought = (await pickTile(cdp, '住宅地')) && (await click(cdp, 'で買う'))
      if (tileBought) {
        await wait(200)
        await click(cdp, '住む')
        await wait(200)
        await viewShot(cdp, vp, '3-town')
      }
      await clickTab(cdp, '蓄え')
    }
    await clickTab(cdp, '人生の行動')
    await click(cdp, '言う')
    await clickTab(cdp, '蓄え')
  }
  await settleDialog(cdp, vp)
  await evaluate(cdp, 'window.scrollTo(0, 0)')
  await shot(cdp, vp, '3-play-late')

  for (let i = 0; i < 16; i++) await advance(cdp, vp)
  await evaluate(cdp, 'window.scrollTo(0, 0)')
  await shot(cdp, vp, '4-result')
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const profile = mkdtempSync(join(tmpdir(), 'cf-shots-'))
  const browser = spawn(
    findBrowser(),
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
    ],
    { stdio: 'ignore' },
  )
  try {
    await waitForDebugger()
    const cdp = await connect()
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    for (const vp of VIEWPORTS) await run(cdp, vp)
    cdp.close()
  } finally {
    browser.kill()
    await wait(500)
    try {
      rmSync(profile, { recursive: true, force: true })
    } catch {
      // the browser may still hold the profile on Windows; it lives in the OS temp folder
    }
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
