// Supplement check-b11.mjs --b12 with actual positions during tab changes.
// Run on the private, seeded emulator. No editing of shifts or credentials.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium,webkit} = createRequire(import.meta.url)('playwright')
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
  : await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const origin = 'http://127.0.0.1:3000'
const center = async locator=>{
  const r = await locator.boundingBox()
  return {x:r.x+r.width/2,y:r.y+r.height/2}
}

async function check(width,height) {
  const mobile = width<=880
  const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    locale:'uk-UA',timezoneId:'Europe/Kyiv',colorScheme:mobile?'dark':'light',reducedMotion:'no-preference'})
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror',error=>errors.push(error.name))
  await page.route('**/*',route=>{
    if (new URL(route.request().url()).origin===origin) return route.continue()
    errors.push('external request')
    return route.abort()
  })
  const nav = page.locator(mobile ? '.b12-dock' : '.zmina-primary-nav')
  const thumb = nav.locator('.b12-indicator')
  const frameCounts = []
  const tab = index=>nav.locator('button').nth(index)
  const select = index=>mobile ? tab(index).tap() : tab(index).click()
  const settled = async index=>{
    await nav.locator('[aria-current=page]').waitFor()
    assert.equal(await tab(index).getAttribute('aria-current'),'page')
    await thumb.evaluate(async node=>{
      await new Promise(resolve=>requestAnimationFrame(resolve))
      await Promise.all(node.getAnimations({subtree:true}).map(a=>a.finished))
    })
    const actual = await center(thumb)
    const expected = await center(tab(index))
    assert.ok(Math.abs(actual.x-expected.x)<1.5,'misaligned at '+[width,index,actual.x,expected.x])
    assert.ok(Math.abs(actual.y-expected.y)<2.5,'vertical alignment at '+[width,index,actual.y,expected.y])
  }
  async function slide(from,to,action=()=>select(to)) {
    const duration = await thumb.evaluate(e=>parseFloat(getComputedStyle(e).transitionDuration))
    assert.ok(duration>=.3 && duration<=.4,'slide duration')
    const start = (await center(tab(from))).x
    const finish = (await center(tab(to))).x
    // Capture the same node across the route change. Global page animations
    // or the tab icon changing colour cannot satisfy the movement check.
    const recording = thumb.evaluate(async node=>{
      const samples = []
      const end = performance.now()+1100
      while (performance.now()<end) {
        await new Promise(resolve=>requestAnimationFrame(resolve))
        const r = node.getBoundingClientRect()
        samples.push([r.left+r.width/2,node.parentElement?.dataset.dragging==='true'])
      }
      return samples
    })
    await page.waitForTimeout(60)
    await action()
    const samples = await recording
    const progress = samples.map(([x])=>(x-start)/(finish-start))
    assert.ok(!samples.some(([,drag])=>drag),'tap detected as drag')
    assert.ok(progress.every(n=>n>-.04 && n<1.04),'indicator left the track')
    const intermediate = new Set(progress.filter(n=>n>.03 && n<.97).map(n=>Math.round(n*100)))
    frameCounts.push(intermediate.size)
    assert.ok(intermediate.size>0,'jump at '+width+'px '+progress.map(n=>n.toFixed(2)))
    await settled(to)
  }

  await page.goto(origin+'/?design=b12')
  await page.locator('html[data-review=b12][data-ui-style=glass] .calendar-month-highlights').waitFor()
  await page.locator('.page-motion').evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished)))
  await settled(0)
  if (mobile) {
    const gap = await page.evaluate(()=>{
      const r = document.querySelector('.calendar-month-highlights').getBoundingClientRect()
      return [document.documentElement.scrollHeight-innerHeight,
        Math.round(document.querySelector('.b12-dock').getBoundingClientRect().top-r.bottom)]
    })
    assert.equal(gap[0],0,'unnecessary scrolling')
    assert.ok(gap[1]>=8 && gap[1]<=22,'calendar clearance '+gap)
    console.log(width,'calendar gap',gap[1],'px')
    // A small unintended finger movement must still trigger a full slide.
    await slide(0,2,async()=>{
      const {x,y} = await center(tab(2))
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x-5,y)
      await page.waitForTimeout(65)
      await page.mouse.up()
    })
  } else await slide(0,2)
  const openAppearance = ()=>page.locator('.pt-settings-quick-appearance').click()
  await openAppearance()
  if (mobile) {
    const lens = nav.locator(':scope > .pt-dock-glass')
    for (const option of ['blur','transparency']) {
      const input = page.locator('#appearance-dock-'+option)
      const read = ()=>lens.evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).backdropFilter].join(' '))
      const before = await read()
      await input.press('Home')
      await page.waitForFunction(id=>document.getElementById(id).value==='0','appearance-dock-'+option)
      assert.notEqual(await read(),before,option)
      await input.press('End')
    }
  }
  for (const style of ['glass','classic','soft','oled']) {
    await page.locator('.appearance-style-card.is-'+style).click()
    await page.locator('html[data-ui-style='+style+']').waitFor()
    await settled(2)
    await slide(2,0)
    await slide(0,2)
    if (style!=='oled') await openAppearance()
  }
  await select(0)
  await page.waitForTimeout(90)
  await select(2)
  await settled(2)
  if (mobile) {
    const from = await center(tab(2))
    const to = await center(tab(1))
    await page.mouse.move(from.x,from.y)
    await page.mouse.down()
    await page.mouse.move(to.x,to.y,{steps:5})
    await nav.locator(':scope[data-dragging=true]').waitFor()
    await page.mouse.up()
    await settled(1)
    await select(0)
    await settled(0)
    await tab(0).press('ArrowRight')
    await settled(1)
    await tab(1).press('End')
    await settled(2)
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await select(0)
  await settled(0)
  assert.equal(await thumb.evaluate(e=>getComputedStyle(e).transitionDuration),'0s')
  if (mobile) {
    await page.setViewportSize({width:320,height:600})
    const last = page.locator('.cal-day').last()
    for (let count=0;count<12;count++) {
      const rows = await last.evaluate(el=>new Set([...el.parentElement.querySelectorAll('.cal-day')].map(d=>d.offsetTop)).size)
      if (rows===6) break
      assert.ok(count<11,'six-week month missing')
      await page.getByRole('button',{name:'Наступний місяць'}).click()
    }
    await page.keyboard.press('End')
    await page.waitForFunction(()=>Math.abs(document.documentElement.scrollHeight-scrollY-innerHeight)<.6)
    const summary = await page.locator('.calendar-month-highlights').boundingBox()
    const clearance = (await nav.boundingBox()).y-summary.y-summary.height
    assert.ok(clearance>=7 && clearance<=10,'six-week clearance '+clearance)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  assert.deepEqual(errors,[])
  // The software renderer may skip frames on the first paint of a large
  // screen. Log the counts for every transition, including the cold one.
  console.log(width,'intermediate positions per transition',frameCounts.join(', '))
  assert.ok(frameCounts.filter(n=>n>=3).length>=frameCounts.length-1,'irregular rendering')
  await page.close()
  console.log(width,'OK · four styles · intermediate positions · rapid reversal · reduced motion',
    mobile ? '· small movement · drag · keyboard · optics · six weeks' : '')
}

try {
  for (const width of [390,1360,900]) await check(width,width===390?844:900)
} finally {await browser.close()}
