import assert from 'node:assert/strict'
import test from 'node:test'
import {calendarStatus} from '../src/web/calendarStatus.ts'

test('blank dates, legacy shifts and worked additional shifts have distinct calendar states',()=>{
  assert.equal(calendarStatus(),undefined)
  assert.equal(calendarStatus({status:'planned'}),'planned')
  assert.equal(calendarStatus({status:'worked',dayType:'work'}),'worked')
  assert.equal(calendarStatus({status:'planned',additionalShifts:[{status:'worked'}]}),'worked')
})

test('an explicit non-working day keeps its own colour even if a shift status is present',()=>{
  for(const dayType of ['off','vacation','sick','unpaid']){
    for(const status of ['planned','worked']) assert.equal(calendarStatus({status,dayType}),dayType)
  }
})
