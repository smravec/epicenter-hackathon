import { mkdirSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright'
import { sel } from './selectors.ts'

export type Options = { headed: boolean; debug: boolean }

const log = (msg: string) => console.log(`\x1b[36m[bot]\x1b[0m ${msg}`)
export { log }

export async function launch(opts: Options): Promise<{ browser: Browser; page: Page }> {
  const browser = await chromium.launch({
    channel: 'chrome', // the installed Google Chrome binary, with its own throwaway profile
    headless: !opts.headed,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--disable-blink-features=AutomationControlled',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  // Headless Chrome announces itself as "HeadlessChrome"; Meet treats that as unsupported.
  const ua = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`
  const context = await browser.newContext({
    userAgent: ua,
    locale: 'en-US',
    viewport: { width: 1280, height: 800 },
    permissions: ['microphone', 'camera'],
  })
  await context.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => undefined }))
  const page = await context.newPage()
  return { browser, page }
}

export async function shot(page: Page, opts: Options, name: string): Promise<void> {
  if (!opts.debug) return
  mkdirSync('debug', { recursive: true })
  await page.screenshot({ path: `debug/${Date.now()}_${name}.png` }).catch(() => {})
}

async function clickIfVisible(page: Page, name: RegExp, timeout = 1500): Promise<boolean> {
  const btn = page.getByRole('button', { name }).first()
  try {
    await btn.waitFor({ state: 'visible', timeout })
    await btn.click()
    return true
  } catch {
    return false
  }
}

export async function join(page: Page, url: string, name: string, opts: Options): Promise<void> {
  log(`opening ${url}`)
  await page.goto(url, { waitUntil: 'domcontentloaded' })

  const nameInput = page.locator(sel.nameInput).first()
  try {
    await nameInput.waitFor({ state: 'visible', timeout: 30_000 })
  } catch {
    await shot(page, opts, 'no-name-input')
    const body = (await page.locator('body').innerText().catch(() => '')).slice(0, 300).replace(/\s+/g, ' ')
    throw new Error(`Meet's join screen did not load (no name field). Page says: "${body}"`)
  }
  await clickIfVisible(page, sel.dismissButtons, 500)
  await nameInput.fill(name)
  log(`name set to "${name}"`)

  if (await clickIfVisible(page, sel.micOff)) log('microphone off')
  if (await clickIfVisible(page, sel.camOff)) log('camera off')
  await shot(page, opts, 'prejoin')

  const joinBtn = page.getByRole('button', { name: sel.joinButton }).first()
  await joinBtn.waitFor({ state: 'visible', timeout: 15_000 })
  const label = (await joinBtn.innerText()).trim()
  await joinBtn.click()
  log(/ask/i.test(label) ? 'asked to join, waiting for the host to admit the bot…' : 'joining…')
}

export async function waitAdmitted(page: Page, opts: Options, timeoutMs = 10 * 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await inCall(page)) {
      log('in the call')
      await shot(page, opts, 'in-call')
      return
    }
    const text = await page.locator('body').innerText().catch(() => '')
    const m = text.match(sel.rejected)
    if (m) {
      await shot(page, opts, 'rejected')
      throw new Error(`Could not join: "${m[0]}"`)
    }
    await page.waitForTimeout(1000)
  }
  throw new Error('Nobody admitted the bot within 10 minutes')
}

export async function enableCaptions(page: Page, opts: Options): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    if (await page.getByRole('button', { name: sel.captionsOff }).first().isVisible().catch(() => false)) break
    if (!(await clickIfVisible(page, sel.captionsOn, 2000))) {
      // Toolbar can be hidden until the mouse moves; the "c" shortcut also toggles captions.
      await page.mouse.move(640, 700)
      await page.keyboard.press('c')
    }
    await page.waitForTimeout(1000)
  }
  const ok = await page.locator(sel.captionsRegion).first().isVisible().catch(() => false)
  await shot(page, opts, 'captions')
  log(ok ? 'captions on, listening' : 'captions should be on, waiting for someone to speak')
}

// The "Leave call" button exists only while we're in the call (it can be hidden
// when the toolbar auto-hides, so check that it's in the page, not that it's visible).
const inCall = async (page: Page) => (await page.locator(sel.leaveButton).count().catch(() => 0)) > 0

// Resolves when the bot is no longer in the call (meeting ended, removed, or left).
export async function waitForEnd(page: Page): Promise<string> {
  let missing = 0
  for (;;) {
    if (page.isClosed()) return 'browser closed'
    if (await inCall(page)) missing = 0
    else if (++missing >= 3) {
      const text = await page.locator('body').innerText().catch(() => '')
      return text.match(sel.ended)?.[0] ?? 'left the call'
    }
    await page.waitForTimeout(2000).catch(() => {})
  }
}

export async function leave(page: Page): Promise<void> {
  const btn = page.locator(sel.leaveButton).first()
  if (await btn.isVisible().catch(() => false)) await btn.click().catch(() => {})
}
