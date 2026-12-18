// Check the seeded, private calendar without changing any records.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium,webkit} = createRequire(import.meta.url)('playwright')
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
  : await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const origin = 'http://127.0.0.1:3000'

async function check(mobile) {
  const page = await browser.newPage({isMobile:mobile,hasTouch:mobile,locale:'uk-UA',
    viewport:mobile ? {width:390,height:844} : {width:1440,height:900},
    colorScheme:mobile?'dark':'light',reducedMotion:'reduce',timezoneId:'Europe/Kyiv'})
  page.setDefaultTimeout(8000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin ? r.continue() : r.abort())
  await page.goto(origin+'/?design=b16')
  await page.locator('.calendar-month-highlights').waitFor()
  assert.equal(await page.locator('html').getAttribute('data-web-ui'),'16')
  assert.equal(await page.locator('.calendar-editor-jump').isVisible(),false)
  assert.equal(await page.locator('.study-side').isVisible(),!mobile)
  const date = page.locator('.cal-day').nth(15)
  if (mobile) await date.tap()
  else await date.press('Enter')
  await page.locator('.study-day:visible .btn-primary').click()
  await page.locator('dialog #calendar-day-editor').waitFor()
  await page.locator('dialog .study-close').click()
  if (mobile) {
    const fits = async()=>{
      for (const [width,height] of [[320,568],[360,640],[375,667],[390,664],[390,844],[430,932]]) {
        await page.setViewportSize({width,height})
        const result = await page.evaluate(()=>{
          const root = document.documentElement
          const bounds = s=>document.querySelector(s).getBoundingClientRect()
          const summary = bounds('.calendar-month-highlights')
          return {
            overflow:root.scrollHeight-innerHeight,
            clear:summary.bottom<=bounds('.b13-dock').top && bounds('.cal-legend').bottom<=summary.top,
            dates:[...document.querySelectorAll('.cal-day')].every(d=>d.scrollHeight<=d.clientHeight+1)
          }
        })
        assert.deepEqual(result,{overflow:0,clear:true,dates:true},width+'×'+height)
      }
    }
    await fits()
    await page.emulateMedia({colorScheme:'light'})
    // A sixth week starts after seven weekday labels and 35 grid cells.
    const sixth = page.locator('.cal-grid > :nth-child(43)')
    for (let i=0;i<12 && !await sixth.count();i++) {
      await page.locator('.study-period [aria-label="Попередній місяць"]').tap()
    }
    await sixth.waitFor({state:'attached'})
    await fits()
  }
  await page.close()
}

try {
  await check(true)
  await check(false)
  console.log('B1.6 calendar fit and day editing passed')
} finally {
  await browser.close()
}
