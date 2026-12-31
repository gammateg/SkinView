import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('qa', { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.error(e.message, e.stack?.slice(0, 500)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 400))
  })
  await page.goto('http://localhost:4173/')
  await page.waitForTimeout(1000)
  console.log((await page.locator('body').innerText()).slice(0, 500))
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(360)
    await page.screenshot({ path: 'qa/' + width + '.png' })
  }
} finally {
  await browser.close()
}
