import { createHash, randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { AuthSession } from '../src/modules/auth/entities/auth-session.entity.js';
import { PasswordResetToken } from '../src/modules/auth/entities/password-reset-token.entity.js';
import {
  IdentityProvider,
  UserIdentity,
} from '../src/modules/auth/entities/user-identity.entity.js';
import { FirebaseTokenVerifier } from '../src/modules/auth/firebase-token-verifier.service.js';
import { MailService } from '../src/modules/mail/mail.service.js';
import { User, UserRole } from '../src/modules/users/entities/user.entity.js';

interface AuthResponse {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

interface RegistrationResponse {
  user: AuthResponse['user'];
  message: string;
}

describe('Authentication endpoints (e2e)', () => {
  let app: NestFastifyApplication | undefined;
  let dataSource: DataSource;
  const email = `auth-${randomUUID()}@example.com`;
  const managedEmail = `managed-${randomUUID()}@example.com`;
  const password = 'correct horse battery staple';
  const changedPassword = 'changed correct horse battery staple';
  const resetPassword = 'reset correct horse battery staple';
  const googleEmail = `google-${randomUUID()}@example.com`;
  const googleSubject = `google-${randomUUID()}`;
  const sendMail = vi.fn().mockResolvedValue(undefined);
  const verifyGoogleIdToken = vi.fn();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailService)
      .useValue({ send: sendMail })
      .overrideProvider(FirebaseTokenVerifier)
      .useValue({ verifyGoogleIdToken })
      .compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    dataSource = app.get(DataSource);
  });

  it('rejects an invalid registration payload', async () => {
    if (!app) {
      throw new Error('Test application was not initialized');
    }

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'not-an-email', password: 'short' },
    });

    expect(response.statusCode).toBe(400);
  });

  it('registers and logs in without persisting credentials in plaintext', async () => {
    if (!app) {
      throw new Error('Test application was not initialized');
    }

    const registrationResponse = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: `  ${email.toUpperCase()}  `, password },
    });
    const registration = registrationResponse.json<RegistrationResponse>();

    expect(registrationResponse.statusCode).toBe(201);
    expect(registration.user).toMatchObject({
      email,
      role: UserRole.USER,
    });
    expect(registration.user).not.toHaveProperty('passwordHash');
    expect(registration).not.toHaveProperty('accessToken');
    expect(registration).not.toHaveProperty('refreshToken');
    expect(registration.message).toBe(
      'Registration successful. You can now sign in',
    );
    expect(sendMail).not.toHaveBeenCalled();

    const storedUser = await dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: registration.user.id })
      .getOneOrFail();
    expect(storedUser.passwordHash).toMatch(/^\$scrypt\$/);
    expect(storedUser.passwordHash).not.toContain(password);

    const storedSessions = await dataSource
      .getRepository(AuthSession)
      .countBy({ userId: registration.user.id });
    expect(storedSessions).toBe(0);

    const duplicateResponse = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password },
    });
    expect(duplicateResponse.statusCode).toBe(409);

    const loginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    });
    const verifiedLogin = loginResponse.json<AuthResponse>();
    expect(loginResponse.statusCode).toBe(200);
    expect(verifiedLogin.user).toMatchObject({
      id: registration.user.id,
      role: UserRole.USER,
    });
    expect(verifiedLogin.accessToken).toBeTypeOf('string');
    expect(verifiedLogin.refreshToken).toBeTypeOf('string');

    const unauthenticatedMeResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
    });
    expect(unauthenticatedMeResponse.statusCode).toBe(401);

    const meResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
    });
    expect(meResponse.statusCode).toBe(200);
    expect(meResponse.json()).toEqual(verifiedLogin.user);

    const userAdminResponse = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
    });
    expect(userAdminResponse.statusCode).toBe(403);

    const usersRepository = dataSource.getRepository(User);
    const managedUser = await usersRepository.save(
      usersRepository.create({
        email: managedEmail,
        passwordHash: 'not-used-for-authentication',
        role: UserRole.USER,
      }),
    );
    await usersRepository.update(
      { id: registration.user.id },
      { role: UserRole.ADMIN },
    );

    const adminListResponse = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
    });
    expect(adminListResponse.statusCode).toBe(200);
    expect(adminListResponse.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: registration.user.id,
          email,
          role: UserRole.ADMIN,
        }),
        expect.objectContaining({
          id: managedUser.id,
          email: managedEmail,
          role: UserRole.USER,
        }),
      ]),
    );

    const invalidRoleResponse = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${managedUser.id}/role`,
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
      payload: { role: 'super-admin' },
    });
    expect(invalidRoleResponse.statusCode).toBe(400);

    const updateRoleResponse = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${managedUser.id}/role`,
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
      payload: { role: UserRole.ADMIN },
    });
    expect(updateRoleResponse.statusCode).toBe(200);
    expect(updateRoleResponse.json()).toMatchObject({
      id: managedUser.id,
      role: UserRole.ADMIN,
    });

    const selfRoleResponse = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${registration.user.id}/role`,
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
      payload: { role: UserRole.USER },
    });
    expect(selfRoleResponse.statusCode).toBe(400);

    const selfDeleteResponse = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${registration.user.id}`,
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
    });
    expect(selfDeleteResponse.statusCode).toBe(400);

    const deleteUserResponse = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${managedUser.id}`,
      headers: { authorization: `Bearer ${verifiedLogin.accessToken}` },
    });
    expect(deleteUserResponse.statusCode).toBe(200);
    expect(deleteUserResponse.json()).toEqual({ message: 'User deleted' });

    const refreshResponse = await app.inject({
      method: 'POST',
      url: '/auth/refresh-token',
      payload: { refreshToken: verifiedLogin.refreshToken },
    });
    const refreshed = refreshResponse.json<AuthResponse>();
    expect(refreshResponse.statusCode).toBe(200);
    expect(refreshed.refreshToken).not.toBe(verifiedLogin.refreshToken);
    expect(refreshed.accessToken).not.toBe(verifiedLogin.accessToken);

    const reusedRefreshResponse = await app.inject({
      method: 'POST',
      url: '/auth/refresh-token',
      payload: { refreshToken: verifiedLogin.refreshToken },
    });
    expect(reusedRefreshResponse.statusCode).toBe(401);

    const refreshedMeResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
      headers: { authorization: `Bearer ${refreshed.accessToken}` },
    });
    expect(refreshedMeResponse.statusCode).toBe(200);

    const logoutResponse = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { authorization: `Bearer ${refreshed.accessToken}` },
    });
    expect(logoutResponse.statusCode).toBe(200);
    expect(logoutResponse.json()).toEqual({ message: 'Logged out' });

    const revokedMeResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
      headers: { authorization: `Bearer ${refreshed.accessToken}` },
    });
    expect(revokedMeResponse.statusCode).toBe(401);

    const revokedRefreshResponse = await app.inject({
      method: 'POST',
      url: '/auth/refresh-token',
      payload: { refreshToken: refreshed.refreshToken },
    });
    expect(revokedRefreshResponse.statusCode).toBe(401);

    const invalidLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'incorrect password' },
    });
    expect(invalidLoginResponse.statusCode).toBe(401);
    expect(invalidLoginResponse.json()).toMatchObject({
      message: 'Invalid email or password',
    });

    const changePasswordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    });
    const changePasswordLogin =
      changePasswordLoginResponse.json<AuthResponse>();
    expect(changePasswordLoginResponse.statusCode).toBe(200);

    const otherDeviceLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    });
    const otherDeviceLogin = otherDeviceLoginResponse.json<AuthResponse>();
    expect(otherDeviceLoginResponse.statusCode).toBe(200);

    const incorrectCurrentPasswordResponse = await app.inject({
      method: 'POST',
      url: '/auth/change-password',
      headers: {
        authorization: `Bearer ${changePasswordLogin.accessToken}`,
      },
      payload: {
        currentPassword: 'incorrect current password',
        newPassword: changedPassword,
      },
    });
    expect(incorrectCurrentPasswordResponse.statusCode).toBe(401);

    const changePasswordResponse = await app.inject({
      method: 'POST',
      url: '/auth/change-password',
      headers: {
        authorization: `Bearer ${changePasswordLogin.accessToken}`,
      },
      payload: { currentPassword: password, newPassword: changedPassword },
    });
    expect(changePasswordResponse.statusCode).toBe(200);
    expect(changePasswordResponse.json()).toEqual({
      message: 'Password changed successfully',
    });

    const currentSessionResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
      headers: {
        authorization: `Bearer ${changePasswordLogin.accessToken}`,
      },
    });
    expect(currentSessionResponse.statusCode).toBe(200);

    const otherSessionResponse = await app.inject({
      method: 'GET',
      url: '/users/me',
      headers: { authorization: `Bearer ${otherDeviceLogin.accessToken}` },
    });
    expect(otherSessionResponse.statusCode).toBe(401);

    const previousPasswordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    });
    expect(previousPasswordLoginResponse.statusCode).toBe(401);

    const changedPasswordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: changedPassword },
    });
    expect(changedPasswordLoginResponse.statusCode).toBe(200);

    const unknownForgotPasswordResponse = await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      payload: { email: `missing-${randomUUID()}@example.com` },
    });
    expect(unknownForgotPasswordResponse.statusCode).toBe(202);
    expect(unknownForgotPasswordResponse.json()).toEqual({
      message:
        'If an account exists for that email, a password reset link has been sent',
    });
    expect(sendMail).not.toHaveBeenCalled();

    const forgotPasswordResponse = await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      payload: { email: `  ${email.toUpperCase()}  ` },
    });
    expect(forgotPasswordResponse.statusCode).toBe(202);
    expect(forgotPasswordResponse.json()).toEqual(
      unknownForgotPasswordResponse.json(),
    );
    expect(sendMail).toHaveBeenCalledOnce();

    const resetMail = sendMail.mock.calls[0]?.[0] as
      { to: string; text: string } | undefined;
    expect(resetMail?.to).toBe(email);
    const resetUrl = resetMail?.text.match(/https?:\/\/\S+$/)?.[0];
    expect(resetUrl).toBeDefined();
    const resetToken = new URL(resetUrl!).searchParams.get('token');
    expect(resetToken).toBeTypeOf('string');

    const storedResetToken = await dataSource
      .getRepository(PasswordResetToken)
      .createQueryBuilder('resetToken')
      .addSelect('resetToken.tokenHash')
      .where('resetToken.userId = :userId', {
        userId: registration.user.id,
      })
      .getOneOrFail();
    expect(storedResetToken.tokenHash).toBe(
      createHash('sha256').update(resetToken!).digest('hex'),
    );
    expect(storedResetToken.tokenHash).not.toBe(resetToken);

    const invalidResetResponse = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: randomUUID(), newPassword: resetPassword },
    });
    expect(invalidResetResponse.statusCode).toBe(400);

    const resetResponse = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: resetToken, newPassword: resetPassword },
    });
    expect(resetResponse.statusCode).toBe(200);
    expect(resetResponse.json()).toEqual({
      message: 'Password reset successfully',
    });

    const reusedResetResponse = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token: resetToken, newPassword: resetPassword },
    });
    expect(reusedResetResponse.statusCode).toBe(400);

    const sessions = await dataSource
      .getRepository(AuthSession)
      .findBy({ userId: registration.user.id });
    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions.every((session) => session.revokedAt instanceof Date)).toBe(
      true,
    );

    const oldPasswordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: changedPassword },
    });
    expect(oldPasswordLoginResponse.statusCode).toBe(401);

    const newPasswordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: resetPassword },
    });
    expect(newPasswordLoginResponse.statusCode).toBe(200);
    expect(newPasswordLoginResponse.json<AuthResponse>().user).toMatchObject({
      id: registration.user.id,
    });
  });

  it('creates and reuses an Odo account for a verified Firebase Google identity', async () => {
    if (!app) {
      throw new Error('Test application was not initialized');
    }
    verifyGoogleIdToken.mockResolvedValue({
      email: googleEmail,
      googleSubject,
    });
    const idToken = 'firebase-id-token-'.repeat(10);

    const firstResponse = await app.inject({
      method: 'POST',
      url: '/auth/firebase',
      payload: { idToken },
    });
    expect(firstResponse.statusCode).toBe(200);
    const firstSession = firstResponse.json<AuthResponse>();
    expect(firstSession.user).toMatchObject({
      email: googleEmail,
      role: UserRole.USER,
    });

    const storedUser = await dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: firstSession.user.id })
      .getOneOrFail();
    expect(storedUser.passwordHash).toBeNull();
    expect(
      await dataSource.getRepository(UserIdentity).findOneByOrFail({
        userId: firstSession.user.id,
        provider: IdentityProvider.GOOGLE,
        subject: googleSubject,
      }),
    ).toBeDefined();

    const secondResponse = await app.inject({
      method: 'POST',
      url: '/auth/firebase',
      payload: { idToken },
    });
    expect(secondResponse.statusCode).toBe(200);
    expect(secondResponse.json<AuthResponse>().user.id).toBe(
      firstSession.user.id,
    );

    const passwordLoginResponse = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: googleEmail, password },
    });
    expect(passwordLoginResponse.statusCode).toBe(401);
  });

  it('does not silently link Google to an existing password account', async () => {
    if (!app) {
      throw new Error('Test application was not initialized');
    }
    verifyGoogleIdToken.mockResolvedValue({
      email,
      googleSubject: `conflict-${randomUUID()}`,
    });

    const response = await app.inject({
      method: 'POST',
      url: '/auth/firebase',
      payload: { idToken: 'firebase-conflict-token-'.repeat(10) },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      message:
        'An Odo account already exists with this email. Sign in with your password.',
    });
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource
        .getRepository(User)
        .delete([{ email }, { email: managedEmail }, { email: googleEmail }]);
    }
    await app?.close();
  });
});
