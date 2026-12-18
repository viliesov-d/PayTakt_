import test from 'node:test'
import assert from 'node:assert/strict'
import {clockArcs} from '../src/web/clock.ts'
import {workedHours} from '../src/lib/calendar.ts'
import {toggleWorkedDay, togglePresetOvertime} from '../src/lib/dayActions.ts'

const day = {id:'2026-12-24', date:'2026-12-24', start:'08:00', end:'16:00', breakMinutes:0, status:'worked', note:''}

test('clock maps 08:00–16:00 from eight to four and deducts breaks only from the total',()=>{
  const shift = {...day, breakMinutes:30, overtimeMinutes:60}
  assert.deepEqual(clockArcs(shift), [{start:480, length:480, ring:0, worked:true, extra:false}])
  assert.equal(workedHours(shift), 7.5)
  assert.deepEqual(clockArcs({...shift, dayType:'off'}), [])
})

test('minute precision survives midnight and multiple laps do not hide each other',()=>{
  const night = {...day, start:'22:15', end:'06:45'}
  assert.deepEqual(clockArcs(night), [{start:615, length:510, ring:0, worked:true, extra:false}])
  for (const [end, lengths] of [['20:00',[720]],['21:00',[720,60]],['08:00',[720,720]]]) {
    assert.deepEqual(clockArcs({...day,end}).map(a=>[a.ring,a.length]), lengths.map((n,i)=>[i,n]))
  }
})

test('shift buttons preserve the actual overtime interval and distinguish plans from worked hours',()=>{
  const preset = {start:'16:00',end:'20:00',breakMinutes:0,basisPoints:12000}
  const plan = togglePresetOvertime(toggleWorkedDay(day),preset)
  assert.equal(workedHours(plan),0)
  assert.ok(clockArcs(plan).every(a=>!a.worked))
  const counted = toggleWorkedDay(plan)
  assert.equal(workedHours(counted),12)
  assert.deepEqual(clockArcs(counted)[1],{start:240,length:240,ring:0,worked:true,extra:true})
  assert.deepEqual(clockArcs(togglePresetOvertime(counted,preset)),clockArcs(day))
})

test('AM and PM segments that share a clock position occupy separate rings',()=>{
  const shift = {...day, end:'10:00', additionalShifts:[{...day,id:'second',start:'20:30',end:'23:00',status:'planned'}]}
  assert.deepEqual(clockArcs(shift)[1], {start:510,length:150,ring:1,worked:false,extra:false})
  assert.equal(workedHours(shift),2)
})
