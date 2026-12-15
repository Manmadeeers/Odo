import type { UserRole } from '../users/entities/user.entity.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthenticationResult {
  user: AuthenticatedUser;
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface RegistrationResult {
  user: AuthenticatedUser;
  message: 'Registration successful. You can now sign in';
}

export interface ForgotPasswordResult {
  message: 'If an account exists for that email, a password reset link has been sent';
}

export interface ResetPasswordResult {
  message: 'Password reset successfully';
}

export type RefreshTokenResult = AuthenticationResult;

export interface LogoutResult {
  message: 'Logged out';
}

export interface ChangePasswordResult {
  message: 'Password changed successfully';
}

export interface AuthenticatedRequestUser extends AuthenticatedUser {
  sessionId: string;
}
