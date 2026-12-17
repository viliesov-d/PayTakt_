// Vite substitutes this module only when building the isolated preview.
import {initializeApp} from 'firebase/app'
import {connectAuthEmulator, initializeAuth, signInWithCustomToken} from 'firebase/auth'
import {initializeFirestore} from 'firebase/firestore'

export const firebaseReady = true
export const firebaseApp = initializeApp({
  projectId: 'demo-paytakt-a1', apiKey: 'demo-only', appId: 'demo-paytakt-a1',
})
export const auth = initializeAuth(firebaseApp)
connectAuthEmulator(auth, location.origin, {disableWarnings: true})
export const db = initializeFirestore(firebaseApp, {
  host: location.host,
  ssl: location.protocol === 'https:',
  experimentalForceLongPolling: true,
})

export async function openPreview() {
  const root = document.getElementById('root')!
  root.textContent = 'Відкриваємо тестовий простір PayTakt…'
  try {
    // The local Auth Emulator accepts a synthetic user ID. No real login is available.
    await signInWithCustomToken(auth, JSON.stringify({uid: 'a1-owner'}))
  } catch (error) {
    root.textContent = 'Тестовий сервер поки недоступний. Онови сторінку за кілька секунд.'
    throw error
  }
}
