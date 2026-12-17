// Run against a seeded, private A1 emulator. Only browser-local choices are changed.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium} = createRequire(import.meta.url)('playwright')
const origin = 'http://127.0.0.1:3000'
const design = ['b15','b14','b13','b12'].find(id=>process.argv.includes('--'+id)) ?? 'b11'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})

async function check(width) {
  const mobile = width < 900
  const detailed = [390,1440].includes(width)
  const page = await browser.newPage({viewport:{width,height:mobile ? 844 : 900}, isMobile:mobile, hasTouch:mobile,
    colorScheme:mobile ? 'dark' : 'light', reducedMotion:detailed ? 'no-preference' : 'reduce',
    timezoneId:'Europe/Kyiv', locale:'uk-UA'})
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', e=>errors.push(e.name))
  page.on('console', m=>{if (m.type()==='error') errors.push('browser error')})
  page.on('response', r=>{if (r.status()>=400) errors.push('HTTP '+r.status())})
  await page.route('**/*', route=>{
    if (new URL(route.request().url()).origin===origin) return route.continue()
    errors.push('external request')
    return route.abort()
  })
  const find = selector=>page.locator(selector)
  const button = name=>page.getByRole('button',{name,exact:true})
  const nav = n=>find('nav:visible button:visible').nth(n).click()
  const fits = async()=>{
    assert.deepEqual(await page.evaluate(()=>{
      const elements = document.querySelectorAll('html,.study-period,.cal-day,.study-row,.study-night,dialog,.study-body,.calendar-panel,.appearance-styles')
      return [...elements].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.className || el.tagName)
    }), [], 'overflow at '+width)
    if (design==='b14' || design==='b15') assert.deepEqual(await page.evaluate(()=>{
      if (document.documentElement.dataset.uiStyle!=='glass') return []
      // Navigation hit areas sit over one painted surface. The logo is a wordmark.
      const elements = document.querySelectorAll('button:not(nav button,.zmina-brand-home),.zmina-primary-nav,.theme-switch')
      return [...elements].filter(el=>{
        if (!el.offsetWidth) return false
        const style = getComputedStyle(el)
        return style.backgroundImage==='none' && /rgba|\//.test(style.backgroundColor)
      }).map(el=>el.className)
    }), [], 'transparent controls at '+width)
  }
  const motion = (selector, expected)=>find(selector).first().evaluate(e=>getComputedStyle(e).animationName)
    .then(name=>assert.equal(name,detailed ? expected : 'none',selector+' at '+width))
  const day = n=>find('.cal-day').nth(n-1)
  const dialog = page.getByRole('dialog')
  const dismiss = async()=>{
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'detached'})
  }
  const openStyles = async()=>{
    await nav(2)
    await find('.pt-settings-home').waitFor()
    await find('.pt-settings-quick-appearance').click()
    await find('.appearance-style-card').first().waitFor()
    assert.equal(await find('.appearance-style-card').count(),4)
  }
  const month = find('.study-period h1')
  const gross = find('.study-gross strong')
  await page.goto(origin+'/?design='+design)
  await find('.calendar-month-highlights').filter({hasText:'940,00'}).waitFor()
  assert.equal(await find('html').getAttribute('data-review'),design)
  assert.ok(await find('.calendar-panel .cal-day').count()>=28)
  const first = await find('.cal-day').first().boundingBox()
  assert.ok(first.y < (mobile ? 320 : 390))
  assert.equal(await find('.study-side').isVisible(),!mobile)
  if (!mobile) {
    const grid = await find('.calendar-panel').boundingBox()
    assert.ok((await find('.study-side').boundingBox()).x >= grid.x + grid.width)
  }
  await fits()
  await motion('.page-motion','pt-in')
  await find('.calendar-payout-switch input').uncheck()
  assert.equal(await find('.calendar-payout-marker').count(),0)
  await find('.calendar-payout-switch input').check()
  await find('.calendar-payout-marker').first().waitFor()
  await find('.calendar-view-options button').nth(2).click()
  assert.ok(await day(15).evaluate(e=>e.classList.contains('cal-day-muted')))
  await find('.calendar-view-options button').first().click()
  await day(15).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await find('.study-day:visible .study-total strong').filter({hasText:'640,00'}).waitFor()
  assert.match(await find('.study-day:visible .dial strong').innerText(),/^10 /)
  await motion('.cal-day.selected','pt-selected')
  await motion('.study-day:visible circle[pathLength]','pt-draw')
  if (mobile) await motion('dialog','pt-sheet')
  await fits()
  await button('Редагувати день').click()
  await dialog.locator('.day-money-entry input').waitFor()
  assert.equal(await dialog.locator('.day-money-entry input').inputValue(),'400')
  await motion('dialog','pt-sheet')
  await fits()
  await dismiss()
  const start = await month.textContent()
  await button('Наступний місяць').click()
  await find('.month-slide-next').waitFor()
  const next = await month.textContent()
  const nextKey = (await find('.cal-day.selected').getAttribute('aria-label')).slice(0,7)
  assert.notEqual(start,next)
  await nav(1)
  await gross.waitFor()
  assert.equal(await month.textContent(),next)
  if (detailed) {
    await button('Деталі нарахувань').click()
    assert.equal(await find('.pay-summary-top input').inputValue(),nextKey)
    await nav(1)
    await gross.waitFor()
    assert.equal(await month.textContent(),next)
  }
  await button('Попередній місяць').click()
  await gross.filter({hasText:'940,00'}).waitFor()
  assert.equal(await month.textContent(),start)
  for (const amount of ['300,00','640,00']) await find('.study-payout strong').filter({hasText:amount}).waitFor()
  await motion('.study-week i','pt-bar')
  await fits()
  await find('.study-details summary').first().click()
  await find('.stats-v09-grid').waitFor()
  await fits()
  await openStyles()
  await fits()
  for (const style of ['glass','soft','classic','oled']) {
    await find('.appearance-style-card.is-'+style).click()
    await find('html[data-ui-style='+style+']').waitFor()
    assert.equal(await find('.appearance-style-card.is-'+style).getAttribute('aria-pressed'),'true')
    if (style==='glass') await find('.appearance-dock-control').waitFor()
    if (style==='oled') break
    if (detailed) {
      await nav(0)
      await find('.calendar-panel').waitFor()
      await fits()
      await openStyles()
    }
  }
  await find('html[data-theme=dark]').waitFor()
  await nav(0)
  await page.reload()
  await find('html[data-ui-style=oled][data-theme=dark] .calendar-panel').waitFor()
  await find('body').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished)))
  assert.equal(await find('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)')
  if (mobile) assert.equal(await find('.pt-web-slider').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(8, 8, 8)')
  await fits()
  if (detailed) {
    await page.emulateMedia({reducedMotion:'reduce'})
    await find('.calendar-layout-launch').click()
    const presets = find('.calendar-layout-presets button')
    await presets.last().click()
    assert.equal(await find('.calendar-day-slot').count(),0)
    assert.equal(await find('.calendar-month-highlights').count(),0)
    await fits()
    await presets.first().click()
    await find('.calendar-layout-launch').click()
    await day(16).click()
    await find('.study-day:visible').waitFor()
    assert.equal(await find('.study-day:visible circle[pathLength]').first().evaluate(e=>getComputedStyle(e).animationName),'none')
    if (mobile) await dismiss()
    await find('.workspace-picker').click()
    await find('.workspace-popover button').filter({hasText:'Погодинна оплата'}).click()
    await find('.calendar-month-highlights').filter({hasText:'800,00'}).waitFor()
    await day(12).click()
    await find('.study-day:visible .study-total strong').filter({hasText:'800,00'}).waitFor()
    if (mobile) await dismiss()
    await find('.workspace-picker').click()
    await find('.workspace-popover button').filter({hasText:'Аванс і зарплата'}).click()
    await find('.calendar-month-highlights').filter({hasText:'940,00'}).waitFor()
    await openStyles()
    for (const [language,title] of [['English','True black'],['Русский','Чистый чёрный'],['Українська','Чистий чорний']]) {
      await find('.paytakt-language-options').getByText(language,{exact:true}).click()
      await find('.appearance-style-card.is-oled').filter({hasText:title}).waitFor()
      await fits()
    }
    if (design!=='b11') {
      await page.goto(origin+'/?design=b11')
      await find('html[data-review=b11] .calendar-month-highlights').waitFor()
      assert.equal(await find('html').getAttribute('data-ui-style'),'classic')
      assert.equal(await find('.b12-indicator').count(),0)
    }
    await page.goto(origin)
    await find('.cal-day.selected').waitFor()
    assert.equal(await find('html').getAttribute('data-ui-style'),'classic')
    assert.equal(await find('html').getAttribute('data-theme'),mobile ? 'dark' : 'light')
    assert.equal(await find('.study-period').count(),0)
    await nav(2)
    await find('.pt-settings-quick-appearance').click()
    await find('.appearance-styles').waitFor()
    assert.equal(await find('.appearance-style-card').count(),3)
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log(width, 'OK · A1 grid · keyboard · day · 940 / 300 / 640 · months · four styles ·',
    detailed ? 'motion + reduced motion · languages · A1 isolation' : 'reduced motion')
}

try {
  for (const width of [1440,320,900,768,1024,390]) await check(width)
} finally {
  await browser.close()
}
