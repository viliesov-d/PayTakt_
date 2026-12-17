// Isolated project and loopback only. Run separately from the pure unit tests.
import {after,before,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing'
import {
  collection,deleteDoc,doc,getDoc,getDocs,serverTimestamp,setDoc,setLogLevel,updateDoc,writeBatch,
} from 'firebase/firestore'
import {defaultPaySettings,normalizePaySettings} from '../src/lib/salary.ts'
import {preparePaySettingsWrite} from '../src/lib/paySettingsPayload.ts'
import {verifyPaySettingsFirestoreShape} from '../src/lib/paySettingsRulesCheck.ts'
import {defaultPerformanceSettings} from '../src/lib/performance.ts'

setLogLevel('silent')
const root='workspaces/finance'
const pay=root+'/paySettings/current'
const day='2026-12-05'
const shift={date:day,start:'09:00',end:'18:00',breakMinutes:60,status:'planned',note:''}
const workspace={name:'Test',kind:'personal',currency:'EUR'}
const payload=(settings=defaultPaySettings)=>{
  const data=preparePaySettingsWrite(settings)
  assert.deepEqual(verifyPaySettingsFirestoreShape(data),[])
  return {...data,updatedAt:serverTimestamp()}
}
let env,owner,other,visitor
before(async()=>{
  env=await initializeTestEnvironment({
    projectId:'demo-paytakt-finance',
    firestore:{host:'127.0.0.1',port:8080,rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')},
  })
  await env.clearFirestore()
  owner=env.authenticatedContext('owner',{email:'owner@example.test'}).firestore()
  other=env.authenticatedContext('other').firestore()
  visitor=env.unauthenticatedContext().firestore()
  const batch=writeBatch(owner)
  batch.set(doc(owner,root),{...workspace,ownerUid:'owner',createdAt:serverTimestamp()})
  batch.set(doc(owner,'users/owner/workspaces/finance'),{...workspace,role:'owner',createdAt:serverTimestamp()})
  await assertSucceeds(batch.commit())
})
after(async()=>env?.cleanup())

test('owner can save canonical, migrated and maximum-sized v5 pay settings',async()=>{
  const ref=doc(owner,pay)
  await assertSucceeds(setDoc(ref,payload()))
  assert.equal((await assertSucceeds(getDoc(ref))).data().version,5)
  const legacy={...defaultPaySettings,version:4,monthlySalary:3100000,mode:'monthly'}
  delete legacy.monthlyOffDayNormMode
  await env.withSecurityRulesDisabled(async context=>{
    await setDoc(doc(context.firestore(),pay),legacy)
  })
  const migrated=normalizePaySettings((await assertSucceeds(getDoc(ref))).data())
  assert.equal(migrated.monthlyOffDayNormMode,'keep_planned')
  assert.equal(migrated.monthlyNormSource,'manual')
  assert.equal((await getDoc(ref)).data().version,4)
  await assertSucceeds(setDoc(ref,payload(migrated)))
  const max={
    ...defaultPaySettings,
    paymentRules:[...Array.from({length:9},(_,i)=>({...defaultPaySettings.paymentRules[0],id:'p'+i,method:'percent',amount:100})),...defaultPaySettings.paymentRules],
    bands:Array.from({length:8},(_,i)=>({id:'b'+i,afterMinutes:i*60,multiplierBasisPoints:10000+i*100})),
    customRules:Array.from({length:10},(_,i)=>({id:'c'+i,title:'Test',trigger:'days_at_least',threshold:i+1,bonus:100})),
  }
  await assertSucceeds(setDoc(ref,payload(max)))
  assert.equal((await getDoc(ref)).data().customRules.length,10)
  await assertSucceeds(deleteDoc(ref))
  await assertSucceeds(setDoc(ref,payload()))
  await assertFails(getDocs(collection(owner,root+'/paySettings')))
  await assertFails(setDoc(doc(owner,root+'/paySettings/other'),payload()))
  await assertFails(getDoc(doc(owner,root+'/paySettings/other')))
  await assertFails(deleteDoc(doc(owner,root+'/paySettings/other')))
  await assertFails(setDoc(doc(owner,'workspaces/missing/paySettings/current'),payload()))
})

test('owner CRUD, queries and isolation for all ledger collections and settings',async()=>{
  const cases=[
    ['shifts',day,shift,{status:'worked'}],
    ['dailyCash',day,{amount:0},{amount:42}],
    ['dailyWages',day,{amount:0},{amount:42}],
    ['monthlySales','2026-12',{amount:0},{amount:42}],
    ['monthlyTargets','2026-12',{amount:0},{amount:42}],
    ['monthlyUnits','2026-12',{count:0},{count:42}],
    ['scheduleTemplates','main',{name:'Test',anchorDate:day,pattern:[{type:'work',start:'09:00',end:'18:00',breakMinutes:60,label:''}]},{name:'Test2'}],
    ['settings','cash',{enabled:true,useForSales:false},{useForSales:true}],
    ['settings','overtime',{start:'18:00',end:'20:00',breakMinutes:0,basisPoints:12000},{basisPoints:15000}],
    ['settings','performance',defaultPerformanceSettings,{manualDailyPay:true}],
  ]
  for(const [name,id,initial,change] of cases){
    const path=root+'/'+name
    const ref=doc(owner,path,id)
    for(const db of [other,visitor])await assertFails(setDoc(doc(db,path,id),initial))
    await assertSucceeds(setDoc(ref,initial))
    await assertSucceeds(updateDoc(ref,change))
    assert.deepEqual((await assertSucceeds(getDoc(ref))).data(),{...initial,...change})
    if(name==='settings')await assertFails(getDocs(collection(owner,path)))
    else await assertSucceeds(getDocs(collection(owner,path)))
    for(const db of [other,visitor]){
      const foreign=doc(db,path,id)
      await assertFails(getDoc(foreign))
      await assertFails(getDocs(collection(db,path)))
      await assertFails(updateDoc(foreign,change))
      await assertFails(deleteDoc(foreign))
    }
    await assertSucceeds(deleteDoc(ref))
  }
})

test('no forged owner, role, admin profile or broad query',async()=>{
  for(const db of [other,visitor]){
    await assertFails(getDoc(doc(db,root)))
    await assertFails(getDocs(collection(db,'users/owner/workspaces')))
    await assertFails(getDoc(doc(db,pay)))
    await assertFails(getDocs(collection(db,root+'/paySettings')))
    await assertFails(setDoc(doc(db,pay),payload()))
    await assertFails(deleteDoc(doc(db,pay)))
    await assertFails(updateDoc(doc(db,root),{ownerUid:'other'}))
  }
  await assertFails(updateDoc(doc(owner,root),{ownerUid:'other'}))
  await assertFails(setDoc(doc(other,'workspaces/forged'),{...workspace,ownerUid:'owner'}))
  await assertFails(setDoc(doc(other,'users/other/workspaces/finance'),{...workspace,role:'owner'}))
  await assertFails(updateDoc(doc(owner,'users/owner/workspaces/finance'),{role:'admin'}))
  await assertFails(setDoc(doc(owner,'users/owner'),{email:'owner@example.test',displayName:'Test',theme:'light',admin:true}))
  await assertFails(getDocs(collection(owner,'workspaces')))
  await assertFails(setDoc(doc(owner,root+'/unknown/item'),{amount:1}))
  await assertFails(deleteDoc(doc(owner,root+'/settings/unknown')))
  await assertFails(getDoc(doc(visitor,'users/owner')))
  await assertFails(setDoc(doc(visitor,'workspaces/guest'),{...workspace,ownerUid:'guest'}))
  await assertFails(setDoc(doc(owner,root+'/dailyCash/'+day),{amount:-1}))
  await assertFails(setDoc(doc(owner,root+'/monthlyUnits/2026-12'),{count:1.5}))
  await assertFails(setDoc(doc(owner,root+'/shifts/'+day),{...shift,date:'2026-12-06'}))
})

test('Firebase anonymous provider cannot create a workspace',async()=>{
  const anon=env.authenticatedContext('guest',{firebase:{sign_in_provider:'anonymous'}}).firestore()
  await assertFails(setDoc(doc(anon,'workspaces/guest'),{...workspace,ownerUid:'guest'}))
})

test('invalid financial calendar dates are denied',async()=>{
  for(const date of ['2026-02-29','2028-02-30','2100-02-29','2026-04-31']){
    await assertFails(setDoc(doc(owner,root+'/dailyWages/'+date),{amount:0}))
    await assertFails(setDoc(doc(owner,root+'/dailyCash/'+date),{amount:0}))
    await assertFails(setDoc(doc(owner,root+'/shifts/'+date),{...shift,date}))
  }
  for(const date of ['2000-02-29','2028-02-29','2100-12-31']){
    await assertSucceeds(setDoc(doc(owner,root+'/dailyWages/'+date),{amount:0}))
  }
})

test('even an owner cannot replace payroll with an incomplete or mistyped document',async()=>{
  const ref=doc(owner,pay)
  for(const invalid of [
    {version:5}, {...payload(),version:4}, {...payload(),ownerUid:'other'}, {...payload(),admin:true},
    {...payload(),hourlyRate:-1}, {...payload(),monthlySalary:'100'}, {...payload(),monthlyNormDays:32},
    {...payload(),unitRate:0.5}, {...payload(),nightEnabled:1}, {...payload(),nightEnd:'24:00'},
    {...payload(),paymentRules:[]}, {...payload(),bands:'wrong'}, {...payload(),customRules:Array(11).fill({})},
  ])await assertFails(setDoc(ref,invalid))
})

test('client retries the wizard and queued edits without replacing existing work',async t=>{
  // Only the app bootstrap is substituted. The real client data/transaction
  // code uses a rules-unit-testing connection, never the Firebase web config.
  const {createServer}=await import('vite')
  const vite=await createServer({
    envFile:false,envPrefix:'PAYTAKT_TEST_ONLY_',server:{middlewareMode:true,watch:null,hmr:false,ws:false},
    optimizeDeps:{noDiscovery:true},plugins:[{
      name:'local-firestore',enforce:'pre',
      load(id){
        if(id.endsWith('/src/lib/firebase.ts'))return `
          export let db
          export const auth={currentUser:{uid:'owner'}}
          export function connect(client){db=client}
        `
      },
    }],
  })
  t.after(()=>vite.close())
  const bootstrap=await vite.ssrLoadModule('/src/lib/firebase.ts')
  bootstrap.connect(owner)
  const data=await vite.ssrLoadModule('/src/lib/data.ts')
  const {flushOfflineQueue}=await vite.ssrLoadModule('/src/lib/offlineSync.ts')
  const {enqueueOffline,readOfflineQueue}=await vite.ssrLoadModule('/src/lib/offlineQueue.ts')
  const {initialOnboardingDraft,makeOnboardingPaySettings,onboardingCalendarDays}=await import('../src/lib/onboarding.ts')
  const storage=new Map()
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),
  }})
  Object.defineProperty(navigator,'onLine',{configurable:true,value:true,writable:true})
  t.after(()=>{
    delete navigator.onLine
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })

  const draft={...initialOnboardingDraft(),mode:'hourly',rate:'100'}
  const days=onboardingCalendarDays(draft,'2026-12','2026-11-30')
  const settings=makeOnboardingPaySettings(draft)
  assert.equal((await data.applyMonthlyPattern('finance',days,'missing')).created,31)
  await data.savePaySettings('finance',settings)
  const ref=doc(owner,root+'/shifts/2026-12-01')
  const originalDay=data.decodeShift(ref.id,(await getDoc(ref)).data())
  const worked={...originalDay,status:'worked',note:'Test'}
  enqueueOffline('owner','finance','shifts',ref.id,originalDay,worked)
  navigator.onLine=false
  await flushOfflineQueue('owner')
  assert.equal(readOfflineQueue('owner').length,1)
  navigator.onLine=true
  await flushOfflineQueue('other')
  assert.equal((await getDoc(ref)).data().status,'planned')
  await flushOfflineQueue('owner')
  assert.deepEqual(readOfflineQueue('owner'),[])
  assert.equal((await data.applyMonthlyPattern('finance',days,'missing')).created,0)
  await data.savePaySettings('finance',settings)
  const saved=(await getDoc(ref)).data()
  assert.equal(saved.status,'worked')
  assert.equal(saved.note,'Test')
  enqueueOffline('owner','finance','shifts',ref.id,originalDay,worked)
  await flushOfflineQueue('owner')
  assert.deepEqual(readOfflineQueue('owner'),[])
  assert.ok(saved.updatedAt.isEqual((await getDoc(ref)).data().updatedAt))

  const wage=doc(owner,root+'/dailyWages/'+day)
  enqueueOffline('owner','finance','dailyWages',day,null,0)
  await setDoc(wage,{amount:200})
  enqueueOffline('owner','finance','dailyWages',day,200,null)
  await flushOfflineQueue('owner')
  assert.equal(readOfflineQueue('owner')[0].state,'conflict')
  assert.equal((await getDoc(wage)).data().amount,200)
})
