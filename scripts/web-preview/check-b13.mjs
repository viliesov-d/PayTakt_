// Exercise real controls on the isolated, seeded preview. No changes to shifts.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium,webkit} = createRequire(import.meta.url)('playwright')
const origin = 'http://127.0.0.1:3000'
const b15 = process.argv.includes('--b15')
const phone = b15 && process.argv.includes('--phone')
const b14 = b15 || process.argv.includes('--b14')
const design = b15 ? 'b15' : b14 ? 'b14' : 'b13'
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
  : await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})

async function checkSpectrum(lens,dark) {
  const filter = await lens.locator('.b13-image').evaluate(e=>getComputedStyle(e).filter)
  assert.equal(filter.includes('-dark'),dark)
  const id = filter.match(/#([\w-]+)/)[1]
  const scales = await lens.locator('#'+id+' feDisplacementMap').evaluateAll(nodes=>
    nodes.map(node=>Math.abs(Number(node.getAttribute('scale')))))
  assert.equal(scales.length,3)
  assert.ok(scales[0]<scales[1] && scales[1]<scales[2] && scales[2]-scales[0]>=7)

  // A valid filter URL alone does not guarantee visible dispersion. Count
  // warm and green fringes that the plain blue artwork cannot produce.
  const frame = await lens.screenshot()
  const pixels = await lens.evaluate(async (_,png)=>{
    const img = new Image()
    img.src = 'data:image/png;base64,'+png
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img,0,0)
    const {data} = ctx.getImageData(0,0,img.width,img.height)
    let warm = 0, green = 0
    for (let i=0;i<data.length;i+=4) {
      const r = data[i], g = data[i+1], b = data[i+2]
      if (r-b>45) warm++
      if (g-r>45 && g-b>20) green++
    }
    return {warm,green}
  },frame.toString('base64'))
  assert.ok(pixels.warm>6 && pixels.green>6,'missing dispersion '+JSON.stringify(pixels))
}

async function check(width,height,colorScheme) {
  const context = await browser.newContext({viewport:{width,height},colorScheme,isMobile:true,hasTouch:true,
    locale:'uk-UA',timezoneId:'Europe/Kyiv'})
  const page = await context.newPage()
  const errors = []
  page.setDefaultTimeout(8000)
  page.on('pageerror',err=>errors.push(err.name))
  await context.route('**/*',route=>{
    if (new URL(route.request().url()).origin===origin) return route.continue()
    errors.push('external request')
    return route.abort()
  })
  await page.goto(origin+'/?design='+design+(phone ? '&lens=canvas' : ''))
  await page.locator('html[data-review='+design+'][data-ui-style=glass] .calendar-month-highlights').waitFor()
  const nav = page.locator('.b13-dock')
  const buttons = nav.getByRole('button')
  const button = i=>buttons.nth(i)
  const lens = nav.locator('.b13-lens')
  if (phone) await page.addStyleTag({content:'.b13-image,.b14-reflection{filter:none!important}'})
  const center = async el=>{
    const r = await el.boundingBox()
    return {x:r.x+r.width/2,y:r.y+r.height/2}
  }
  const settled = async i=>page.waitForFunction(index=>{
    const nav = document.querySelector('.b13-dock')
    const button = nav?.querySelectorAll('button')[index]
    if (button?.getAttribute('aria-current')!=='page') return false
    const a = button.getBoundingClientRect(), b = nav.querySelector('.b13-lens').getBoundingClientRect()
    return Math.abs(a.x+a.width/2-b.x-b.width/2)<.65 && Math.abs(b.height-53)<.2
  },i)
  await settled(0)
  assert.equal(await buttons.count(),3)
  for (const [i,title] of ['Календар','Мої гроші','Налаштування'].entries()) {
    assert.equal(await button(i).getAttribute('aria-label'),title)
    assert.ok((await button(i).boundingBox()).height>=44)
  }
  const start = await center(button(0)), finish = await center(button(2))
  const step = (finish.x-start.x)/2
  const move = index=>page.mouse.move(start.x+index*step,start.y)
  const resting = await lens.boundingBox()
  await move(0)
  await page.mouse.down()
  await page.waitForFunction(()=>document.querySelector('.b13-lens').getBoundingClientRect().height>=72)
  const raised = await lens.boundingBox()
  const bar = await nav.locator('.b13-bar').boundingBox()
  assert.ok(raised.width>resting.width*1.15 && raised.height<77 && raised.x>0)
  assert.ok(raised.x<bar.x && raised.y<bar.y && raised.y+raised.height>bar.y+bar.height)
  assert.ok(await nav.locator('.b13-lens .b13-item').first().evaluate(e=>
    e.getBoundingClientRect().height>1.1*document.querySelector('.b13-plain .b13-item').getBoundingClientRect().height))
  const history = await page.evaluate(()=>window.history.length)
  if (b14) {
    // Leaving the dock vertically, then hiding the browser toolbar, used to
    // drop the drag. Neither should select another page or end the gesture.
    await page.mouse.move(width-2,start.y-180)
    await page.setViewportSize({width,height:height-46})
    await page.mouse.move(2,start.y-240)
    await page.waitForFunction(x=>{
      const b = document.querySelector('.b13-lens').getBoundingClientRect()
      return b.height>71 && b.left+b.width/2<x+3
    },start.x)
    await page.setViewportSize({width,height})
    await page.mouse.move(finish.x,height-2)
    await page.waitForFunction(x=>{
      const b = document.querySelector('.b13-lens').getBoundingClientRect()
      return b.height>71 && b.left+b.width/2>x-3
    },finish.x)
    assert.equal(await button(0).getAttribute('aria-current'),'page')
  }
  for (const index of [.5,1.5,1,2]) {
    await move(index)
    await page.waitForFunction(i=>{
      const b = document.querySelector('.b13-lens').getBoundingClientRect()
      // The visual track widens while the actual hit targets stay put.
      const icons = document.querySelectorAll('.b13-plain .b13-item')
      const a = icons[Math.floor(i)].getBoundingClientRect()
      const z = icons[Math.ceil(i)].getBoundingClientRect()
      const x = (a.left+a.right+z.left+z.right)/4
      return Math.abs(b.x+b.width/2-x)<2
    },index)
    if (index===.5) {
      assert.notEqual(await nav.locator('.b13-plain').evaluate(e=>getComputedStyle(e).clipPath),'none')
      if (phone) {
        const projection = lens.locator('.b15-projection')
        assert.ok(await projection.isVisible())
        const result = await projection.evaluate(canvas=>{
          const {width:w,height:h} = canvas
          const {data} = canvas.getContext('2d').getImageData(0,0,w,h)
          let warm = 0, green = 0
          for (let i=0;i<data.length;i+=4) {
            if (data[i+3]<90) continue
            if (data[i]-data[i+2]>45) warm++
            if (data[i+1]-data[i]>45 && data[i+1]-data[i+2]>20) green++
          }
          const solid = y=>data[4*(w*y+Math.floor(w/2))+3]>120
          return warm>20 && green>20 && !solid(18) && solid(30) && !solid(h-19) && solid(h-31)
        })
        assert.ok(result,'missing rail bend or dispersion without SVG filters')
        await page.mouse.up()
        await context.close()
        assert.deepEqual(errors,[])
        return
      }
      assert.notEqual(await nav.locator('.b13-image').evaluate(e=>getComputedStyle(e).filter),'none')
      if (b15) await checkSpectrum(lens,colorScheme==='dark')
      if (b14) {
        const reflected = nav.locator('.b14-reflection')
        assert.match(await reflected.evaluate(e=>getComputedStyle(e).filter),/-rail/)
        const rail = await reflected.locator('.b14-rail').boundingBox()
        const actual = await nav.locator('.b13-plain .b14-rail').boundingBox()
        for (const key of ['x','y','width','height']) assert.ok(Math.abs(rail[key]-actual[key])<1,'panel alignment')
      }
    }
    if (b15 && index===1.5 && !process.env.WEBKIT_PATH) {
      await page.emulateMedia({contrast:'more'})
      for (const layer of ['.b13-image','.b14-reflection']) {
        assert.equal(await lens.locator(layer).evaluate(e=>getComputedStyle(e).filter),'none')
      }
      assert.equal(await lens.locator('.b13-crystal').evaluate(e=>getComputedStyle(e).display),'none')
      await page.emulateMedia({contrast:'no-preference'})
    }
    if (b15 && index===1) {
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.b13-image')).filter==='none')
    }
    assert.equal(await button(0).getAttribute('aria-current'),'page')
    assert.ok(await page.locator('.calendar-panel').isVisible())
  }
  const right = await nav.locator('.b13-lens .b13-item span').last().boundingBox()
  assert.ok(right.x+right.width<width && right.width<raised.width-8)
  await page.mouse.up()
  await settled(2)
  await page.locator('.pt-settings-home').waitFor()
  assert.equal(await page.evaluate(()=>window.history.length),history+1,'drag commits once')

  // Sample one and the same lens throughout a tap. A page transition on its
  // own cannot produce any intermediate positions or a raised silhouette.
  const recording = lens.evaluate(async node=>{
    const samples = []
    const until = performance.now()+1100
    while (performance.now()<until) {
      await new Promise(resolve=>requestAnimationFrame(resolve))
      const r = node.getBoundingClientRect()
      samples.push([r.x+r.width/2,r.height])
    }
    return samples
  })
  await button(0).tap()
  const samples = await recording
  await settled(0)
  const middle = new Set(samples.filter(([x])=>x>start.x+2 && x<finish.x-2).map(([x])=>Math.round(x)))
  assert.ok(middle.size>=2,'tap jumped '+JSON.stringify(samples))
  assert.ok(samples.some(([,h])=>h>56),'tap lift')
  assert.ok(samples.every(([x])=>x>start.x-12 && x<finish.x+12),'overshoot')
  await button(2).tap()
  await page.waitForTimeout(65)
  await button(1).tap()
  await settled(1)
  await button(1).press('End')
  await settled(2)
  await button(2).press('ArrowLeft')
  await settled(1)
  await button(0).press('Space')
  await settled(0)
  await button(1).press('Enter')
  await settled(1)

  // Chromium's input protocol also lets us interrupt an actual touch stream.
  if (!process.env.WEBKIT_PATH && width===390) {
    const touch = await context.newCDPSession(page)
    const send = (type,x,y=start.y)=>touch.send('Input.dispatchTouchEvent',{
      type, touchPoints:x===undefined ? [] : [{x,y}],
    })
    await send('touchStart',start.x+step)
    await send('touchMove',finish.x,b14 ? start.y-235 : start.y)
    await page.waitForFunction(x=>document.querySelector('.b13-lens').getBoundingClientRect().left>x,start.x+step)
    await send('touchCancel')
    await settled(1)
    await send('touchStart',start.x+step)
    if (b14) {
      await send('touchMove',2,start.y-125)
      await send('touchMove',width-2,start.y-340)
      await page.waitForFunction(x=>{
        const r = document.querySelector('.b13-lens').getBoundingClientRect()
        return r.left+r.width/2>x-3 && r.height>70
      },finish.x)
      assert.equal(await button(1).getAttribute('aria-current'),'page')
    } else await send('touchMove',finish.x)
    await send('touchEnd')
    await settled(2)
    await button(1).tap()
    await settled(1)
    await touch.detach()
  }

  // Orientation change during a press must not route or leave the lens raised.
  await move(1)
  await page.mouse.down()
  await move(0)
  await page.setViewportSize({width:width+30,height})
  await settled(1)
  await page.mouse.up()
  await settled(1)
  await page.emulateMedia({reducedMotion:'reduce'})
  await button(0).tap()
  await settled(0)
  await button(0).press('End')
  await settled(2)
  await page.locator('.pt-settings-quick-appearance').click()
  for (const key of ['blur','transparency']) {
    const input = page.locator('#appearance-dock-'+key)
    const read = ()=>nav.evaluate(e=>[
      getComputedStyle(e.querySelector('.b14-rail') ?? e.querySelector('.pt-dock-glass')).backgroundColor,
      getComputedStyle(e.querySelector('.pt-dock-glass')).backdropFilter,
    ].join(' '))
    const before = await read()
    await input.press('Home')
    await page.waitForFunction(id=>document.getElementById(id).value==='0','appearance-dock-'+key)
    assert.notEqual(before,await read(),key)
  }
  await page.locator('.appearance-gradient-option').nth(1).click()
  await page.locator('html[data-ui-gradient=on]').waitFor()
  assert.match(await lens.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/linear-gradient/)
  await page.locator('.appearance-style-card.is-soft').click()
  await page.locator('.b12-dock').waitFor()
  assert.equal(await nav.count(),0)
  // Compare the saved style in another tab, keeping the first emulator stream open.
  const previous = await context.newPage()
  const baseline = b15 ? 'b14' : b14 ? 'b13' : 'b12'
  await previous.goto(origin+'/?design='+baseline)
  const dock = b14 ? '.b13-dock' : '.b12-dock'
  await previous.locator('html[data-review='+baseline+'][data-ui-style=glass] '+dock).waitFor()
  assert.equal(await previous.locator(b15 ? '.b13-lens filter[id$="-dark"]' : b14 ? '.b14-rail' : '.b13-dock').count(),0)
  assert.deepEqual(errors,[])
  await context.close()
  console.log(width,colorScheme,'OK · heights',resting.height,raised.height.toFixed(1),'· intermediate positions',middle.size)
}

try {
  await check(390,844,'light')
  await check(320,600,'dark')
} finally {
  await browser.close()
}
