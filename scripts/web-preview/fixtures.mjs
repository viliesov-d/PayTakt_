import {initializeApp, deleteApp} from 'firebase/app'
import {connectFirestoreEmulator, doc, getFirestore, serverTimestamp, writeBatch} from 'firebase/firestore'
import {defaultPaySettings} from '../../src/lib/salary.ts'
import {preparePaySettingsWrite} from '../../src/lib/paySettingsPayload.ts'
import {defaultPerformanceSettings} from '../../src/lib/performance.ts'

export const projectId = 'demo-paytakt-a1'
const uid = 'a1-owner'
const email = 'a1@example.test'
const displayName = 'Тест PayTakt'

export async function seed(authPort, dbPort) {
  const response = await fetch(
    `http://127.0.0.1:${authPort}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:batchCreate`,
    {
      method: 'POST',
      headers: {'content-type': 'application/json', authorization: 'Bearer owner'},
      body: JSON.stringify({users: [{localId: uid, displayName, email, emailVerified: true}]}),
      redirect: 'error',
    },
  )
  if (!response.ok || (await response.json()).errors?.length) throw Error('Cannot seed Auth Emulator')

  const app = initializeApp({projectId})
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', dbPort, {mockUserToken: {sub: uid, email}})
  try {
    const spaces = [
      {id: 'a1-manual', name: 'Аванс і зарплата', manual: true},
      {id: 'a2-hourly', name: 'Погодинна оплата', manual: false},
    ]
    const setup = writeBatch(db)
    setup.set(doc(db, 'users', uid), {displayName, email, theme: 'system', createdAt: serverTimestamp()})
    for (const {id, name} of spaces) {
      const fields = {name, kind: 'personal', createdAt: serverTimestamp()}
      setup.set(doc(db, 'workspaces', id), {...fields, ownerUid: uid})
      setup.set(doc(db, 'users', uid, 'workspaces', id), {...fields, role: 'owner'})
    }
    await setup.commit()
    const month = new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Kyiv'}).slice(0, 7)
    const extra = {start: '17:00', end: '19:00', breakMinutes: 0, basisPoints: 12000}
    for (const {id, manual} of spaces) {
      const batch = writeBatch(db)
      const put = (path, data) => batch.set(doc(db, 'workspaces', id, path), {...data, updatedAt: serverTimestamp()})
      put('paySettings/current', preparePaySettingsWrite({
        ...defaultPaySettings, hourlyRate: 10000, overtimeEnabled: true, overtimeEntryMode: 'marked',
      }))
      put('settings/performance', {...defaultPerformanceSettings, manualDailyPay: manual})
      put('settings/overtime', extra)
      for (const day of manual ? [15, 16] : [12]) {
        const date = month + '-' + day
        const shift = {date, start: '09:00', end: '17:00', breakMinutes: 0, status: 'worked', note: ''}
        if (day === 16) shift.overtimeExtra = {...extra, status: 'worked'}
        put('shifts/' + date, shift)
        if (manual) put('dailyWages/' + date, {amount: day === 15 ? 30000 : 40000})
      }
      await batch.commit()
    }
  } finally {
    await deleteApp(app)
  }
}
