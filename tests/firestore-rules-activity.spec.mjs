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

  // Older PayTakt profiles contain these three pre-existing fields.
  // Updating only lastActiveAt must remain possible without deleting history.
  await env.withSecurityRulesDisabled(async context=>{
    await setDoc(doc(context.firestore(),'users','legacy'),{
      email:'legacy@example.test',displayName:'Legacy',theme:'light',
      createdAt:Timestamp.fromMillis(1794000000000),
      lastSeenAt:Timestamp.fromMillis(1794000000000),
      lastAppVersion:'2.0.0-beta.4',
      lastPlatform:'web',
    })
  })
  const legacyUser=env.authenticatedContext('legacy',{email:'legacy@example.test'})
  const legacyRef=doc(legacyUser.firestore(),'users','legacy')
  await assertSucceeds(updateDoc(legacyRef,{lastActiveAt:serverTimestamp()}))
  const after=await assertSucceeds(getDoc(legacyRef))
  assert.equal(after.data().lastPlatform,'web')
  assert.equal(after.data().lastAppVersion,'2.0.0-beta.4')
  assert.equal(after.data().lastSeenAt instanceof Timestamp,true)
  assert.equal(after.data().lastActiveAt instanceof Timestamp,true)
  // Retaining legacy fields doesn't grant permission to change them.
  await assertFails(updateDoc(legacyRef,{lastPlatform:'android'}))
  await assertFails(updateDoc(legacyRef,{lastAppVersion:'fake'}))
  await assertFails(updateDoc(legacyRef,{lastSeenAt:serverTimestamp()}))
  // New profiles still must not inject unvalidated legacy telemetry.
  const newUser=env.authenticatedContext('newuser',{email:'newuser@example.test'})
  await assertFails(setDoc(doc(newUser.firestore(),'users','newuser'),{
    email:'newuser@example.test',displayName:'New profile',theme:'system',
    lastPlatform:'web',
  }))

  console.log('lastActiveAt: server time only, owner-only, existing profile updates unaffected')
}finally{await env.cleanup()}
