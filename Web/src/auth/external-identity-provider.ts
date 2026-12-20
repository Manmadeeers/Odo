import { FirebaseError } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { firebaseApp } from './firebase-app'

const POPUP_CANCELLED_CODES = new Set([
  'auth/cancelled-popup-request',
  'auth/popup-closed-by-user',
  'auth/user-cancelled',
])

export interface ExternalIdentityProvider {
  signInWithGoogle: () => Promise<string | null>
  signOut: () => Promise<void>
}

class FirebaseGoogleIdentityProvider implements ExternalIdentityProvider {
  private readonly auth = getAuth(firebaseApp)

  async signInWithGoogle() {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })

    try {
      // Odo owns the persistent session. Firebase is only used for the
      // one-time identity handoff to the API.
      await setPersistence(this.auth, inMemoryPersistence)
      const credential = await signInWithPopup(this.auth, provider)
      return await credential.user.getIdToken(true)
    } catch (error: unknown) {
      if (error instanceof FirebaseError) {
        if (POPUP_CANCELLED_CODES.has(error.code)) return null
        if (error.code === 'auth/popup-blocked') {
          throw new Error(
            'Google sign-in popup was blocked. Allow pop-ups and try again.',
          )
        }
        if (error.code === 'auth/unauthorized-domain') {
          throw new Error('This domain is not authorized for Google sign-in.')
        }
        if (error.code === 'auth/network-request-failed') {
          throw new Error(
            'Google sign-in is unavailable right now. Please try again.',
          )
        }
      }

      throw new Error(
        'Firebase could not complete Google sign-in. Please try again.',
      )
    }
  }

  signOut() {
    return signOut(this.auth)
  }
}

export const externalIdentityProvider: ExternalIdentityProvider =
  new FirebaseGoogleIdentityProvider()
