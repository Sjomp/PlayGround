#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [[ -z "${CAPTURE_URL:-}" || -z "${CAPTURE_DIR:-}" ]]; then
  echo 'Set CAPTURE_URL and CAPTURE_DIR.' >&2
  exit 1
fi

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"

exec /usr/bin/time -p node --input-type=module - <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) {
  console.error('Set CAPTURE_URL and CAPTURE_DIR.')
  process.exit(1)
}
try {
  new URL(url)
} catch {
  console.error(`Invalid CAPTURE_URL: ${url}`)
  process.exit(1)
}

const started = performance.now()
const elapsed = (from) => ((performance.now() - from) / 1000).toFixed(2)
const log = (message) => console.log(`[capture] ${message}`)
const transient = (error) => Object.assign(error, { exitCode: 75 })
const defect = (message) => Object.assign(new Error(message), { exitCode: 1 })

const runtime = join(process.env.HOME || '', '.local/share/omgithub-playwright')
const runtimeDir = process.env.RUNTIME_DIR || '/home/runner/work/_temp/omgithub-runtime'
const views = [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true }
]

let chromium
let config
let browser
let exitCode = 0

try {
  try {
    const require = createRequire(join(runtime, 'package.json'))
    ;({ chromium } = require('playwright'))
    config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
    if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
    try {
      const captures = require(join(runtimeDir, 'scripts/wip-screenshots.cjs'))
      if (captures && typeof captures.instrument === 'function') captures.instrument({ chromium })
    } catch (error) {
      log(`WIP instrumentation skipped: ${error.message}`)
    }
  } catch (error) {
    throw transient(error)
  }

  const launchStart = performance.now()
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(transient)
  log(`browser launched in ${elapsed(launchStart)}s`)

  for (const view of views) {
    const viewStart = performance.now()
    const file = join(output, `final-${view.name}.png`)
    rmSync(file, { force: true })
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
      isMobile: view.mobile,
      hasTouch: view.mobile
    }).catch(transient)
    const page = await context.newPage().catch(transient)
    page.setDefaultTimeout(30000)
    const failures = []
    const cacheTag = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    let cacheSeq = 0
    // Preview CDNs may keep old module/CSS variants for hours after a new
    // deployment. Cache-bust subresources at capture time while preserving the
    // exact document URL under test.
    await page.route('**/*', async (route) => {
      const request = route.request()
      try {
        const target = new URL(request.url())
        if (request.method() === 'GET' && target.origin === new URL(url).origin && request.resourceType() !== 'document') {
          target.searchParams.set('__capture', `${cacheTag}-${++cacheSeq}`)
          await route.continue({ url: target.href })
          return
        }
      } catch { /* fall through to the original request */ }
      await route.continue()
    })
    page.on('pageerror', (error) => {
      console.error(`[capture] ${view.name} pageerror: ${error.message}`)
      failures.push(`pageerror: ${error.message}`)
    })
    page.on('response', (response) => {
      try {
        if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
          failures.push(`HTTP ${response.status()}: ${response.url()}`)
        }
      } catch { /* ignore malformed response URLs */ }
    })

    const gotoStart = performance.now()
    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      throw transient(error)
    }
    if (!response || !response.ok()) {
      const status = response?.status()
      const error = new Error(`HTTP ${status ?? 'no response'} loading ${url}`)
      error.exitCode = !response || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1
      throw error
    }
    log(`${view.name} navigation in ${elapsed(gotoStart)}s (HTTP ${response.status()})`)

    const readyStart = performance.now()
    await page.locator('body').waitFor({ state: 'visible', timeout: 15000 }).catch((error) => {
      if (!browser.isConnected()) throw transient(error)
      throw defect(`Body did not become visible: ${error.message}`)
    })
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 30000 }).catch((error) => {
      if (!browser.isConnected()) throw transient(error)
      throw defect(`Fonts did not finish loading: ${error.message}`)
    })
    await page.waitForFunction(
      () => !!window.__wegwijs && /Klaar/.test(document.querySelector('#title-loading')?.textContent || ''),
      null,
      { timeout: 60000 }
    ).catch((error) => {
      if (!browser.isConnected()) throw transient(error)
      throw defect(`Game did not finish rendering: ${error.message}`)
    })
    const canvasReady = await page.evaluate(() => {
      const canvas = document.querySelector('#game')
      return !!(canvas && canvas.width > 0 && canvas.height > 0 && canvas.getContext('2d'))
    })
    if (!canvasReady) throw defect('Game canvas is missing or has no drawable surface')
    log(`${view.name} rendered content ready in ${elapsed(readyStart)}s`)

    if (process.env.CAPTURE_AUTO_START !== 'false') {
      const startStart = performance.now()
      const selector = process.env.CAPTURE_START_SELECTOR || '#btn-start'
      const clicked = await page.evaluate((sel) => {
        const el = document.querySelector(sel)
        if (!el) return { ok: false, reason: 'not-found' }
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') return { ok: false, reason: 'disabled' }
        el.click()
        return { ok: true }
      }, selector)
      log(`${view.name} auto-start ${clicked.ok ? 'clicked' : clicked.reason}`)
      if (!clicked.ok) throw defect(`Start control ${selector} ${clicked.reason}`)
      await page.waitForFunction(
        () => window.__wegwijs?.G?.state === 'playing' &&
          getComputedStyle(document.querySelector('#title-overlay')).visibility === 'hidden' &&
          getComputedStyle(document.querySelector('#hud')).visibility === 'visible',
        null,
        { timeout: 30000 }
      ).catch((error) => {
        if (!browser.isConnected()) throw transient(error)
        throw defect(`Game did not enter playable state: ${error.message}`)
      })
      await page.waitForTimeout(1000)
      log(`${view.name} entered gameplay in ${elapsed(startStart)}s`)
    } else {
      await page.waitForTimeout(600)
    }

    const shotStart = performance.now()
    const bytes = await page.screenshot({ path: file, type: 'png', timeout: 30000 }).catch((error) => {
      if (error.name === 'TimeoutError' || !browser.isConnected()) throw transient(error)
      throw error
    })
    log(`${view.name} screenshot ${file} (${bytes?.length ?? 0} bytes) in ${elapsed(shotStart)}s`)
    if (!bytes || bytes.length < 5000) failures.push(`screenshot too small (${bytes?.length ?? 0} bytes)`)
    if (failures.length) throw defect(`Rendered page reported failures: ${failures.join('; ')}`)
    log(`${view.name} view complete in ${elapsed(viewStart)}s`)

    await page.close().catch(() => {})
    await context.close().catch(() => {})
  }
} catch (error) {
  console.error(`[capture] ${error?.stack || error}`)
  exitCode = error?.exitCode || ((browser && !browser.isConnected()) ? 75 : 1)
} finally {
  if (browser) {
    const closeStart = performance.now()
    try {
      await browser.close()
      log(`browser closed in ${elapsed(closeStart)}s`)
    } catch (error) {
      console.error(`[capture] browser close failed: ${error.message}`)
      if (!exitCode) exitCode = 75
    }
  }
  log(`finished with exit code ${exitCode} in ${elapsed(started)}s`)
  process.exitCode = exitCode
}
NODE
