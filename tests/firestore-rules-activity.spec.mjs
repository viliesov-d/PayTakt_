// Run with the Firebase emulator, never against real user data.
// npx firebase-tools emulators:exec --only firestore 'node tests/firestore-rules-activity.spec.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing'
import {doc,setDoc,updateDoc,serverTimestamp,getDoc,getDocs,collection,Timestamp} from 'firebase/firestore'

const env=await initializeTestEnvironment({
  projectId:'demo-paytakt-activity',
  firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8'),
    host:'127.0.0.1',port:8080},
})
try{
  await env.clearFirestore()
  const alice=env.authenticatedContext('alice',{email:'alice@example.test'})
  const bob=env.authenticatedContext('bob',{email:'bob@example.test'})
  const profile=doc(alice.firestore(),'users','alice')
  const fields={email:'alice@example.test',displayName:'Alice',theme:'system',
    createdAt:serverTimestamp()}
  await assertSucceeds(setDoc(profile,fields))
  await assertSucceeds(updateDoc(profile,{lastActiveAt:serverTimestamp()}))
  const stored=await assertSucceeds(getDoc(profile))
  assert.equal(stored.data().lastActiveAt instanceof Timestamp,true)

  // Existing profile theme writes continue to work after introducing lastActiveAt.
  await assertSucceeds(updateDoc(profile,{theme:'dark'}))

  // Can't forge/future-date last activity, change identity or delete the field.
  await assertFails(updateDoc(profile,{lastActiveAt:Timestamp.fromMillis(Date.now()+86400000)}))
  await assertFails(updateDoc(profile,{lastActiveAt:null}))
  await assertFails(updateDoc(profile,{email:'other@example.test'}))
  await assertFails(getDoc(doc(bob.firestore(),'users','alice')))
  await assertFails(updateDoc(doc(bob.firestore(),'users','alice'),{
    lastActiveAt:serverTimestamp(),
  }))
  await assertFails(getDocs(collection(bob.firestore(),'users')))

  await assertSucceeds(setDoc(doc(bob.firestore(),'users','bob'),{
    email:'bob@example.test',displayName:'Bob',theme:'light',createdAt:serverTimestamp(),
  }))
  await assertSucceeds(updateDoc(doc(bob.firestore(),'users','bob'),{
    lastActiveAt:serverTimestamp(),
  }))
  console.log('lastActiveAt: server time only, owner-only, existing profile updates unaffected')
}finally{await env.cleanup()}
