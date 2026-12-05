import {doc,serverTimestamp,updateDoc} from 'firebase/firestore'
import {db} from './firebase'

/** Update only the authenticated user's existing Firestore profile.
 * Failure to send optional telemetry must never break PayTakt.
 */
export async function trackUserActivity(uid:string):Promise<void>{
  if(!db||!uid)return
  await updateDoc(doc(db,'users',uid),{lastActiveAt:serverTimestamp()})
}
