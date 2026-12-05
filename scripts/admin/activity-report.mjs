#!/usr/bin/env node
/** Local-only report of Firebase Auth accounts and foreground usage.
 * NEVER run in public CI: emails and sign-in timestamps are private.
 * Requires Google Application Default Credentials with project owner access.
 * Optional dependency: npm install --no-save firebase-admin
 */
import {writeFile} from 'node:fs/promises'
import {summarizeActivity} from '../../src/lib/activityPolicy.ts'

const id=process.env.FIREBASE_PROJECT_ID||'paytakt'
let adminApp,adminAuth,adminDb
try{
  ({initializeApp:adminApp,applicationDefault:adminDb}=await import('firebase-admin/app'))
  ;({getAuth:adminAuth}=await import('firebase-admin/auth'))
}catch{
  console.error('Firebase Admin SDK не встановлений. Виконай npm install --no-save firebase-admin.')
  process.exitCode=1
  process.exit()
}
const {getFirestore}=await import('firebase-admin/firestore')
const app=adminApp({credential:adminDb(),projectId:id})
const fmt=time=>time===null?'—':new Date(time).toLocaleString('uk-UA',{
  timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',
})
const safeDate=value=>Number.isFinite(Date.parse(value??''))?Date.parse(value):null
const csvCell=value=>{
  const valueStr=String(value??'')
  const safe=/^[=+\-@\t\r]/.test(valueStr)?"'"+valueStr:valueStr
  return '"'+safe.replaceAll('"','""')+'"'
}
try{
  let pageToken
  const authUsers=[]
  do {
    const result=await adminAuth(app).listUsers(1000,pageToken)
    authUsers.push(...result.users)
    pageToken=result.pageToken
  }while(pageToken)
  const snapshot=await getFirestore(app).collection('users')
    .select('email','displayName','lastActiveAt').get()
  const profiles=new Map(snapshot.docs.map(doc=>[doc.id,doc.data()]))
  const users=authUsers.map(user=>{
    const profile=profiles.get(user.uid)
    const millis=profile?.lastActiveAt?.toMillis?.()??null
    return {
      uid:user.uid,
      email:user.email??profile?.email??'',
      name:profile?.displayName??user.displayName??'',
      lastActiveAtMillis:millis,
      lastSignInMillis:safeDate(user.metadata.lastSignInTime),
    }
  }).sort((a,b)=>(b.lastActiveAtMillis??-1)-(a.lastActiveAtMillis??-1))
  const now=Date.now()
  const summary=summarizeActivity(users,now)
  console.log('\nPayTakt — звіт використання (Firebase: '+id+')')
  console.log('Зареєстровано в Firebase Auth: '+authUsers.length)
  console.log('Профілів Firestore: '+snapshot.size)
  console.log('Мають запис про активність: '+summary.tracked)
  console.log('Користувалися за останні 24 години: '+summary.last24h)
  console.log('Користувалися за останні 7 днів: '+summary.last7days)
  console.log('Користувалися за останні 30 днів: '+summary.last30days)
  console.log('— Рахуємо активність тільки після розгортання нового механізму.')
  console.table(users.map(u=>({
    email:u.email,ім’я:u.name,
    'Останнє використання (Київ)':fmt(u.lastActiveAtMillis),
    'Останній вхід (Київ)':fmt(u.lastSignInMillis),
  })))
  const target=process.argv.find(x=>x.startsWith('--csv='))?.slice(6)
  if(target){
    const header=['UID','Email','Ім’я','Останнє використання, Київ','Останній вхід, Київ']
    const rows=users.map(u=>[u.uid,u.email,u.name,fmt(u.lastActiveAtMillis),fmt(u.lastSignInMillis)])
    const csv='\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')
    await writeFile(target,csv,{encoding:'utf8',flag:'wx'})
    console.log('Звіт CSV збережено локально: '+target+' (НЕ завантажуй його у публічний GitHub).')
  }
}finally{
  const {deleteApp}=await import('firebase-admin/app')
  await deleteApp(app)
}
