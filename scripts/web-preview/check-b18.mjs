// Read-only checks on the initial private demo. No calendar writes.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium, webkit} = createRequire(import.meta.url)('playwright')
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
  : await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const origin = 'http://127.0.0.1:3000'

async function check(width, theme) {
  const mobile = width<900
  const page = await browser.newPage({viewport:{width,height:mobile?844:900},
    isMobile:mobile,hasTouch:mobile,locale:'uk-UA',colorScheme:theme,timezoneId:'Europe/Kyiv',reducedMotion:'reduce'})
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror',e=>errors.push(e.name))
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin ? r.continue() : r.abort())
  await page.goto(origin+'/?design=b18')
  const summary = page.locator('.calendar-month-highlights')
  await summary.locator('.money-unit').waitFor()
  assert.equal(await page.locator('html').getAttribute('data-web-ui'),'18')

  // Some WebKit versions use ₴. Reproduce the three-letter suffix in
  // a temporary copy of the summary, without changing the stored amounts.
  const fits = await summary.evaluate(source=>{
    const clone = source.cloneNode(true)
    source.after(clone)
    const unit = clone.querySelector('.money-unit')
    const amount = unit.parentElement
    unit.textContent = 'грн'
    amount.firstChild.textContent = '27\u00a0900,00 '
    const range = document.createRange()
    range.selectNodeContents(unit)
    const fits = ()=>range.getClientRects().length===1 && amount.scrollWidth<=amount.clientWidth+1
    const result = fits()
    amount.style.width = '5em'
    const wraps = fits() && unit.getBoundingClientRect().top>amount.getBoundingClientRect().top+5
    clone.remove()
    return {result,wraps}
  })
  assert.deepEqual(fits,{result:true,wraps:true})

  const date = page.locator('.cal-day').nth(15)
  if (mobile) await date.tap()
  else await date.press('Enter')
  const card = page.locator('.study-day:visible')
  const actions = card.locator('.shift-actions button')
  await actions.first().waitFor()
  assert.equal(await actions.count(),2)
  assert.equal(await actions.first().getAttribute('aria-pressed'),'true')
  assert.match(await actions.last().innerText(),/Прибрати 2\sгод/)
  assert.equal(await card.locator('.shift-clock strong').innerText(),'10 год')
  assert.equal(await card.locator('.shift-clock svg g').count(),2)
  assert.ok(await actions.evaluateAll(buttons=>buttons.every(el=>el.offsetHeight>=44 && el.scrollWidth<=el.clientWidth+1)))
  const transparent = links=>links.evaluateAll(list=>list.length>0 && list.every(el=>{
    const css = getComputedStyle(el)
    return css.backgroundColor==='rgba(0, 0, 0, 0)' && css.backgroundImage==='none' && css.boxShadow==='none'
  }))
  assert.ok(await transparent(card.locator('.study-link')))
  await card.locator('.study-link').click()
  await page.locator('.study-finance').waitFor()
  assert.ok(await transparent(page.locator('.study-finance .study-link')))
  assert.deepEqual(errors,[])
  await page.close()
  console.log('B1.8 OK',width,theme)
}

try {
  await check(320,'dark')
  await check(1024,'light')
} finally {await browser.close()}
