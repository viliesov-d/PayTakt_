// Run on the private emulator. One moving stripe should appear twice, with
// its two images travelling in opposite directions across the top edge.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium,webkit} = createRequire(import.meta.url)('playwright')
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH})
  : await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'})
const origin = 'http://127.0.0.1:3000'
try {
  const page = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    isMobile:true,hasTouch:true,locale:'uk-UA',colorScheme:'light',reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin ? r.continue() : r.abort())
  const nav = page.locator('.b13-dock')
  async function geometry(version) {
    await page.goto(origin+'/?design='+version)
    await nav.locator('button').last().tap()
    await page.locator('.pt-settings-home').waitFor()
    return nav.evaluate(el=>{
      const style = getComputedStyle(el)
      return [style.getPropertyValue('--tint'),style.getPropertyValue('--frost'),
        ...[el,...el.querySelectorAll('button')].map(n=>n.getBoundingClientRect().toJSON())]
    })
  }
  const before = await geometry('b16')
  assert.deepEqual(await geometry('b17'),before)
  const box = await nav.boundingBox()
  await page.evaluate(y=>{
    const mark = document.createElement('div')
    mark.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:72px;z-index:2;background:white'
    const main = document.querySelector('.main-content')
    main.append(mark)
    mark.style.top = y-mark.getBoundingClientRect().top+'px'
    const stripe = document.createElement('div')
    stripe.style.cssText = 'height:3px;margin-top:8px;background:black'
    mark.append(stripe)
  },box.y)
  const trace = async scroll=>{
    await page.evaluate(offset=>window.scrollTo(0,offset),scroll)
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(null)))))
    // Include the entire filter region so the browser has the source pixels.
    const png = await page.screenshot({clip:box})
    return page.evaluate(async bytes=>{
      const img = new Image()
      img.src = 'data:image/png;base64,'+bytes
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img,0,0)
      const column = ctx.getImageData(240,0,1,img.height).data
      const dip = (start,end)=>{
        const reds = Array.from({length:end-start},(_,i)=>column[4*(start+i)])
        if (Math.max(...reds)-Math.min(...reds)<14) throw Error('Missing reflection: '+reds)
        return start+reds.indexOf(Math.min(...reds))
      }
      return [dip(3,16),dip(17,39)]
    },png.toString('base64'))
  }
  const a = await trace(0), b = await trace(3)
  assert.ok(b[0]>a[0] && b[1]<a[1],JSON.stringify({a,b}))
  console.log('B1.7 mirrored scroll, dock geometry and appearance controls passed',a,b)
} finally {
  await browser.close()
}
