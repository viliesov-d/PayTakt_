import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {buildMonthAnalytics, payoutsInMonth} from '../src/lib/analytics.ts'
import {defaultPaySettings, moneyUA, calculatePay} from '../src/lib/salary.ts'
import {defaultPerformanceSettings} from '../src/lib/performance.ts'
import {initialOnboardingDraft,makeOnboardingPaySettings} from '../src/lib/onboarding.ts'
import {validateDailyCash, estimatedDailyBaseWage} from '../src/lib/dailyCash.ts'

const month='2026-12'
const day=(date,patch={})=>({id:date,date,start:'09:00',end:'17:00',breakMinutes:0,status:'worked',note:'',...patch})
const hourly={...defaultPaySettings,hourlyRate:10000}

async function loadModule(t,path){
  // Transform the existing TSX without a listening port, browser, or Firebase session.
  const vite=await createServer({envFile:false,envPrefix:'PAYTAKT_TEST_ONLY_',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  return vite.ssrLoadModule(path)
}

test('manual advance and remainder agree on the actual Pay page and calendar across New Year',async t=>{
  const {PayPageV5}=await loadModule(t,'/src/components/SalaryPages.tsx')
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,11,22)})
  const shifts=[day('2026-12-15'),day('2026-12-16',{
    overtimeExtra:{start:'17:00',end:'19:00',status:'worked',breakMinutes:0,basisPoints:12000},
  })]
  const dailyWages={'2026-12-15':30000,'2026-12-16':40000}
  const performance={...defaultPerformanceSettings,manualDailyPay:true}
  const {result,forecast}=buildMonthAnalytics(shifts,month,hourly,0,0,performance,0,0,dailyWages)
  assert.equal(result.gross,94000)
  assert.equal(forecast.firstHalfEarnings,30000)
  const january=payoutsInMonth(shifts,'2027-01',hourly,{},{},performance,{},{},dailyWages)
  assert.equal(january.find(x=>x.id==='2026-12:salary').amount,64000)
  const html=renderToStaticMarkup(createElement(PayPageV5,{
    workspaceName:'Demo',loaded:true,settings:hourly,shifts,performance,dailyWages,
    targets:{},cashByMonth:{},salesByMonth:{},unitsByMonth:{},
  }))
  // The web layout allows a break before the currency, keeping the unit intact.
  const amounts=[...html.matchAll(/<strong>([^<]+) <bdi class="money-unit">([^<]+)<\/bdi><\/strong>/g)]
    .map(([,amount,unit])=>amount+' '+unit)
  const shows=minor=>amounts.includes(moneyUA(minor).replace(/\s(?=\S+$)/u,' '))
  assert.ok(shows(94000),'monthly total')
  assert.ok(shows(30000),'advance excludes post-15th independent overtime')
  assert.ok(shows(64000),'January remainder includes December overtime')
  assert.equal(shifts[1].overtimeExtra.status,'worked')
})

test('wizard split uses the selected advance day and clamps it only in short months',()=>{
  const settings=makeOnboardingPaySettings({...initialOnboardingDraft(),mode:'hourly',rate:'100',advanceDay:31,payout:'split'})
  const {forecast}=buildMonthAnalytics([day('2028-02-10')],'2028-02',settings)
  assert.equal(forecast.events.find(e=>e.id==='advance').date,'2028-02-29')
  assert.equal(settings.paymentRules[0].day,31)
  assert.equal(defaultPaySettings.paymentRules[0].day,25)
})

test('legacy shift without plannedMinutes has the same base in the journal and monthly engine',()=>{
  const shifts=[day('2026-12-10',{breakMinutes:30}),day('2026-12-18',{status:'planned',breakMinutes:30})]
  const settings={...hourly,mode:'monthly',monthlySalary:200000,monthlyAccrualBasis:'hours'}
  const pay=calculatePay(shifts,month,settings)
  assert.equal(pay.gross,100000)
  assert.equal(estimatedDailyBaseWage(shifts[0].date,shifts,settings),pay.gross)
})

test('editing a legacy shift keeps the original norm without counting extra segments',async t=>{
  const {decodeShift,dayPayload}=await loadModule(t,'/src/lib/data.ts')
  const raw=day('2026-12-05',{breakMinutes:30,additionalShifts:[
    {id:'extra',start:'18:00',end:'19:00',breakMinutes:0,status:'worked',kind:'extra',note:''},
  ]})
  const shift=decodeShift(raw.date,raw)
  assert.equal(shift.plannedMinutes,450)
  assert.equal(dayPayload({...shift,end:'18:00'}).plannedMinutes,450)
  assert.equal(decodeShift(raw.date,{...raw,plannedMinutes:0}).plannedMinutes,0)
  assert.equal(raw.plannedMinutes,undefined)
})

test('civil dates and zero cash and wages remain valid east and west of UTC',async t=>{
  const {validateDailyWage}=await loadModule(t,'/src/lib/data.ts')
  const prior=process.env.TZ
  try{
    for(const zone of ['Pacific/Kiritimati','Etc/GMT+12','Europe/Kyiv','America/New_York']){
      process.env.TZ=zone
      for(const check of [validateDailyCash,validateDailyWage]){
        check({date:'2028-02-29',amount:0})
        assert.throws(()=>check({date:'2027-02-29',amount:0}))
      }
    }
  }finally{if(prior===undefined)delete process.env.TZ;else process.env.TZ=prior}
})

test('clock-only overnight pay stays in the starting month, including DST and New Year',()=>{
  for(const date of ['2026-03-28','2026-10-24','2026-12-31']){
    const shifts=[day(date,{start:'22:00',end:'06:00',breakMinutes:30})]
    const settings={...hourly,nightEnabled:true}
    const result=calculatePay(shifts,date.slice(0,7),settings)
    assert.equal(result.workedMinutes,450)
    assert.equal(result.nightPaidMinutes,450)
    assert.equal(result.gross,97500)
    if(date.endsWith('12-31'))assert.equal(calculatePay(shifts,'2027-01',settings).gross,0)
  }
})

test('rounding and the advance never create a second base across pay modes',()=>{
  const shifts=[day('2026-12-15',{end:'09:30'}),day('2026-12-16',{status:'planned'})]
  const settings={...hourly,hourlyRate:101,shiftRate:205,unitRate:150,monthlySalary:701}
  for(const [mode,expected] of [['hourly',51],['monthly',351],['per_shift',205],['per_unit',450]]){
    const {result,forecast}=buildMonthAnalytics(shifts,month,{...settings,mode},0,3)
    assert.equal(result.gross,expected)
    assert.equal(forecast.events.reduce((sum,e)=>sum+e.amount,0),expected)
    assert.equal(forecast.firstHalfEarnings,mode==='per_unit'?0:expected)
  }
})
