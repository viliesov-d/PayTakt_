import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {shouldRecordActivity,summarizeActivity,ACTIVITY_INTERVAL_MS} from '../src/lib/activityPolicy.ts'

const now=Date.parse('2026-12-05T08:00:00Z')
const min=60_000

test('heartbeat throttles for 15 minutes, including across refreshes',()=>{
  assert.equal(ACTIVITY_INTERVAL_MS,15*min)
  assert.equal(shouldRecordActivity(now,undefined),true)
  assert.equal(shouldRecordActivity(now,now-14*min),false)
  assert.equal(shouldRecordActivity(now,now-15*min),true)
  assert.equal(shouldRecordActivity(now,now+1),true) // device clock corrected backwards
  assert.equal(shouldRecordActivity(now,Number.NaN),true)
})

test('unique users active today/week/month exclude missing, invalid or future timestamps',()=>{
  const records=[
    {uid:'a',lastActiveAtMillis:now-2*min},
    {uid:'b',lastActiveAtMillis:now-2*60*min},
    {uid:'c',lastActiveAtMillis:now-5*24*60*min},
    {uid:'d',lastActiveAtMillis:now-20*24*60*min},
    {uid:'e',lastActiveAtMillis:null},
    {uid:'f',lastActiveAtMillis:now+min},
  ]
  const s=summarizeActivity(records,now)
  assert.deepEqual(s,{tracked:4,last24h:2,last7days:3,last30days:4})
})

test('activity profile writes use a server timestamp without changing salary data',()=>{
  const activity=readFileSync(new URL('../src/lib/activityTracker.ts',import.meta.url),'utf8')
  const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8')
  assert.match(activity,/serverTimestamp\(\)/)
  assert.match(activity,/updateDoc\(doc\(db,'users',uid\)/)
  assert.match(app,/trackUserActivity\(session\.uid\)/)
  assert.match(app,/visibilitychange/)
  assert.match(app,/ACTIVITY_INTERVAL_MS/)
  assert.doesNotMatch(activity,/workspaces|paySettings|shifts|dailyCash/)
})

test('profile rules permit only owner-written lastActiveAt equal to request.time',()=>{
  const rules=readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')
  const section=rules.match(/match \/users\/\{uid\} \{([\s\S]*?)match \/workspaces\/\{workspaceId\}/)?.[1]
  assert.ok(section)
  assert.match(rules,/function validProfile\(\)[\s\S]*?lastActiveAt/)
  assert.match(section,/isUser\(uid\)/)
  assert.match(section,/request\.time/)
  assert.match(section,/lastActiveAt/)
  assert.match(section,/allow list, delete: if false/)
})
