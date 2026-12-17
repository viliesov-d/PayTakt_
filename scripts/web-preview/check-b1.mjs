// The mockup must work even when every API request is blocked.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium} = createRequire(import.meta.url)('playwright')
const origin = 'http://127.0.0.1:3000'
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
try {
  for (const width of [390, 1440, 320, 768, 900, 1024]) {
    const mobile = width < 900
    const page = await browser.newPage({viewport: {width, height: mobile ? 844 : 900}, isMobile: mobile,
      hasTouch: mobile, locale: 'uk-UA', colorScheme: mobile ? 'dark' : 'light', reducedMotion: 'reduce'})
    const errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', err => errors.push(err.name))
    page.on('console', msg => {if (['warning','error'].includes(msg.type())) errors.push(msg.type())})
    page.on('response', r => {if (!r.ok()) errors.push(r.status())})
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === origin && route.request().method() === 'GET' &&
        (url.pathname === '/' || url.pathname === '/favicon.svg' || url.pathname.startsWith('/assets/'))) return route.continue()
      errors.push('unexpected request')
      return route.abort()
    })
    const button = name => page.getByRole('button', {name, exact: true})
    const nav = id => page.locator('nav a[href="#' + id + '"]').click()
    const fits = async () => assert.deepEqual(await page.evaluate(() => {
      const nodes = document.querySelectorAll('html, .cell, .period, .surface, dialog, .line, .choices, nav')
      return [...nodes].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)
    }), [], 'overflow at ' + width)
    await page.goto(origin + '/?design=b1')
    const selected = page.locator('.cell[aria-pressed=true]')
    await selected.waitFor()
    assert.ok((await page.locator('.cell').first().boundingBox()).y < 330)
    await fits()
    for (const theme of mobile ? ['Світла', 'Темна'] : ['Темна', 'Світла']) {
      await button(theme + ' тема').click()
      await fits()
    }
    await selected.focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Enter')
    assert.match(await selected.getAttribute('aria-label'), /^15 грудня/)
    if (mobile) await page.getByRole('dialog').waitFor()
    await button('Редагувати зміну').click()
    const amount = page.getByLabel('Заробіток за зміну, ₴')
    await amount.fill('-1')
    await button('Зберегти в макеті').click()
    await page.getByRole('alert').waitFor()
    await fits()
    await amount.fill('315')
    await button('Зберегти в макеті').click()
    await page.locator('.recap').filter({hasText: '955 ₴'}).waitFor()
    await nav('money')
    await page.locator('.gross').filter({hasText: '955 ₴'}).waitFor()
    for (const value of ['315 ₴', '640 ₴']) await page.locator('.payout').filter({hasText: value}).waitFor()
    await fits()
    await nav('settings')
    await page.locator('.settings a[href="#rules"]').click()
    await page.locator('summary').last().click()
    await fits()
    await page.locator('.back').click()
    await page.locator('.settings a[href="#wizard"]').click()
    await button('Усі сфери').click()
    assert.equal(await page.getByRole('radio').count(), 17)
    await fits()
    await button('Далі').click()
    await button('Далі').click()
    await page.getByText('Перевір свій вибір').waitFor()
    await nav('calendar')
    await button('Наступний місяць').click()
    await page.locator('h1').filter({hasText: '2027'}).waitFor()
    await button('Попередній місяць').click()
    await page.locator('.cell[aria-label^="17 грудня"]').click()
    await button('Позначити відпрацьованою').click()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state: 'detached'})
    await page.reload()
    await page.locator('.recap').filter({hasText: '940 ₴'}).waitFor()
    assert.deepEqual(errors, [])
    console.log(width, 'OK · layout · keyboard · wages · settings · isolated requests · reset')
    await page.close()
  }
} finally {
  await browser.close()
}
