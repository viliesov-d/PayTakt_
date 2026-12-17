// Read-only browser checks for the freshly seeded A1 preview.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
const {chromium} = createRequire(import.meta.url)('playwright')
const base = 'http://127.0.0.1:3000'
const landing = await fetch(base, {redirect: 'error'})
assert.match(landing.headers.get('content-security-policy'), /connect-src 'self'/)
assert.match(await landing.text(), /<title>Тест A1 · PayTakt/)
for (const path of ['/.env', '/src/lib/firebase.ts', '/emulator/v1/projects/demo-paytakt-a1/config', '/sw.js']) {
  assert.equal((await fetch(base + path, {redirect: 'error'})).status, 404)
}
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  for (const [width, colorScheme] of [[1360, 'light'], [390, 'dark']]) {
    const page = await browser.newPage({viewport: {width, height: 850}, colorScheme,
      timezoneId: 'Europe/Kyiv', locale: 'uk-UA', hasTouch: width < 500, isMobile: width < 500})
    page.setDefaultTimeout(10000)
    const errors = []
    await page.route('**/*', route => {
      const {origin} = new URL(route.request().url())
      if (origin === base) return route.continue()
      errors.push('external request to ' + origin)
      return route.abort()
    })
    page.on('pageerror', error => errors.push(error.name))
    page.on('console', msg => { if (msg.type() === 'error') errors.push('browser error') })
    page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status()) })
    const choose = async name => {
      await page.locator('.workspace-picker').click()
      await page.locator('.workspace-popover button').filter({hasText: name}).click()
      await page.locator('.workspace-name strong').filter({hasText: name}).waitFor({state: 'attached'})
    }
    const money = amount => page.getByText(amount + ',00 грн', {exact: true}).first().waitFor({state: 'attached'})
    const button = name => page.getByRole('button', {name, exact: true})
    await page.goto(base)
    await money(940)
    assert.equal(await page.locator('.alert-banner').count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await button('Мої гроші').click()
    await page.locator('.salary-dashboard-value').filter({hasText: '940,00'}).waitFor()
    await button('Деталі нарахувань').click()
    await page.locator('.salary-total strong').filter({hasText: '940,00'}).waitFor()
    for (const [name, value] of [['Аванс за першу половину', '300,00'], ['Залишок зарплати', '640,00']]) {
      const row = page.locator('.payment-forecast .pay-line').filter({hasText: name})
      assert.ok((await row.innerText()).includes(value))
    }
    await choose('Погодинна оплата')
    await money(800)
    await page.reload()
    await money(800)
    await choose('Погодинна оплата')
    await money(800)
    await choose('Аванс і зарплата')
    await money(940)
    assert.equal(await page.locator('.alert-banner').count(), 0)
    assert.deepEqual(errors, [])
    console.log(width, colorScheme, 'OK · 940 / 300 / 640 · 800 · reload · switch · same origin')
    await page.close()
  }
} finally {
  await browser.close()
}
