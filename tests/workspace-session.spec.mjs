// Optional Chromium integration test. Nothing is served, written to dist or sent to Firebase.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')

const {output}=await build({
  envFile:false,envPrefix:'PAYTAKT_TEST_ONLY_',
  build:{write:false,minify:false},
  plugins:[{
    name:'test-accounts',enforce:'pre',
    resolveId(source,importer){
      if(importer?.endsWith('/src/App.tsx')&&source==='./lib/data')return 'virtual:account-data'
      if(source==='firebase/auth')return 'virtual:auth'
    },
    load(id){
      if(id.endsWith('/src/lib/firebase.ts'))return 'export const firebaseReady=true,auth={currentUser:null},db=null'
      if(id==='virtual:auth')return `
        export function onAuthStateChanged(auth,fn){
          window.login=uid=>{
            auth.currentUser=uid?{uid,email:uid+'@example.test',emailVerified:true}:null
            return fn(auth.currentUser)
          }
          window.login('A')
          return ()=>{}
        }
        export const signOut=()=>window.login(null)
        export const sendEmailVerification=()=>{},reload=()=>{},signInWithEmailAndPassword=()=>{},
          createUserWithEmailAndPassword=()=>{},updateProfile=()=>{},sendPasswordResetEmail=()=>{}
      `
      if(id==='virtual:account-data')return `
        export * from '/src/lib/data.ts'
        import {defaultPaySettings} from '/src/lib/salary.ts'
        import {defaultPerformanceSettings} from '/src/lib/performance.ts'
        export const ensureProfile=async user=>({name:user.uid})
        export async function loadWorkspaces(uid){
          if(uid==='slow')await new Promise(resolve=>window.release=resolve)
          return [uid,uid+'2'].map(id=>({id,name:'Space '+id,role:'owner',kind:'personal'}))
        }
        const listen=value=>(id,fn)=>{fn(value);return ()=>{}}
        export const subscribeTemplates=listen([]), subscribeOvertimePreset=listen(null),
          subscribeShifts=listen([]), subscribePaySettings=listen(defaultPaySettings),
          subscribeMonthlySales=listen({}), subscribeMonthlyUnits=listen({}),
          subscribeDailyCash=listen([]), subscribeCashPreferences=listen({enabled:false,useForSales:false}),
          subscribePerformanceSettings=listen(defaultPerformanceSettings), subscribeMonthlyTargets=listen({}),
          subscribeDailyWages=listen({})
      `
    }
  }]
})

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try{
  for(const [width,colorScheme] of [[1360,'light'],[390,'dark']]){
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:850},colorScheme})
    await context.route('**/*',route=>{
      const url=new URL(route.request().url())
      const name=url.pathname.slice(1)||'index.html'
      const file=output.find(item=>item.fileName===name)
      if(url.origin!=='https://paytakt.test'||!file)return route.abort()
      const contentType=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'text/javascript'
      return route.fulfill({contentType,body:file.type==='chunk'?file.code:file.source})
    })
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(5000)
    await page.goto('https://paytakt.test/')
    const waitForSpace=id=>page.waitForFunction(id=>document.querySelector('.workspace-name strong')?.textContent==='Space '+id,id)
    const startSlowLogin=async()=>{
      await page.evaluate(()=>{window.release=null;window.pending=window.login('slow')})
      await page.waitForFunction(()=>typeof window.release==='function')
    }
    const finishSlowLogin=()=>page.evaluate(async()=>{
      window.release()
      await window.pending
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    await waitForSpace('A')
    await startSlowLogin()
    await page.evaluate(()=>window.login('B'))
    await waitForSpace('B')
    await finishSlowLogin()
    assert.equal(await page.locator('.workspace-name strong').textContent(),'Space B')
    await page.locator('.workspace-picker').click()
    await page.locator('.workspace-popover button').nth(1).click()
    await waitForSpace('B2')
    await page.locator('.workspace-picker').click()
    await page.locator('.workspace-popover .current').click()
    await page.locator('.workspace-popover').waitFor({state:'detached'})
    await waitForSpace('B2')
    await startSlowLogin()
    await page.evaluate(()=>window.login(null))
    await finishSlowLogin()
    await page.locator('.auth-layout').waitFor()
    assert.equal(await page.evaluate(()=>localStorage.getItem('paytakt-workspace:slow')),null)
    assert.deepEqual(errors,[])
    console.log(width,colorScheme,'session switch, reselect and logout OK')
    await context.close()
  }
}finally{await browser.close()}
