import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

export interface VerifiedGoogleIdentity {
  email: string;
  googleSubject: string;
}

@Injectable()
export class FirebaseTokenVerifier {
  private readonly auth: Auth | null;

  constructor(configService: ConfigService) {
    const projectId = configService.get<string>('FIREBASE_PROJECT_ID');
    if (!projectId) {
      this.auth = null;
      return;
    }

    const appName = `odo-auth-${projectId}`;
    const app =
      getApps().find((candidate) => candidate.name === appName) ??
      initializeApp({ projectId }, appName);
    this.auth = getAuth(app);
  }

  async verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleIdentity> {
    if (!this.auth) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on the Odo server',
      );
    }

    try {
      const decoded = await this.auth.verifyIdToken(idToken);
      const googleIdentities = decoded.firebase.identities['google.com'];
      const googleSubject = Array.isArray(googleIdentities)
        ? googleIdentities.find(
            (identity): identity is string =>
              typeof identity === 'string' && identity.length > 0,
          )
        : undefined;
      const email = decoded.email?.trim().toLowerCase();

      if (
        decoded.firebase.sign_in_provider !== 'google.com' ||
        decoded.email_verified !== true ||
        !email ||
        !googleSubject
      ) {
        throw new UnauthorizedException('Invalid Google sign-in token');
      }

      return { email, googleSubject };
    } catch (error: unknown) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException(
        'Invalid or expired Google sign-in token',
      );
    }
  }
}
