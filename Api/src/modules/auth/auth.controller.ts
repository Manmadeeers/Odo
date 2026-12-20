import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AccessTokenGuard } from './access-token.guard.js';
import { AuthService } from './auth.service.js';
import type {
  AuthenticationResult,
  AuthenticatedRequestUser,
  ChangePasswordResult,
  ForgotPasswordResult,
  LogoutResult,
  RegistrationResult,
  RefreshTokenResult,
  ResetPasswordResult,
} from './auth.types.js';
import { CurrentUser } from './current-user.decorator.js';
import {
  changePasswordSchema,
  type ChangePasswordDto,
} from './dto/change-password.dto.js';
import {
  firebaseLoginSchema,
  type FirebaseLoginDto,
} from './dto/firebase-login.dto.js';
import { loginSchema, type LoginDto } from './dto/login.dto.js';
import {
  forgotPasswordSchema,
  type ForgotPasswordDto,
} from './dto/forgot-password.dto.js';
import { registerSchema, type RegisterDto } from './dto/register.dto.js';
import {
  refreshTokenSchema,
  type RefreshTokenDto,
} from './dto/refresh-token.dto.js';
import {
  resetPasswordSchema,
  type ResetPasswordDto,
} from './dto/reset-password.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(
    @Body({ schema: registerSchema }) input: RegisterDto,
  ): Promise<RegistrationResult> {
    return this.authService.register(input);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(
    @Body({ schema: loginSchema }) input: LoginDto,
  ): Promise<AuthenticationResult> {
    return this.authService.login(input);
  }

  @Post('firebase')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  firebaseLogin(
    @Body({ schema: firebaseLoginSchema }) input: FirebaseLoginDto,
  ): Promise<AuthenticationResult> {
    return this.authService.loginWithFirebase(input.idToken);
  }

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  refreshToken(
    @Body({ schema: refreshTokenSchema }) input: RefreshTokenDto,
  ): Promise<RefreshTokenResult> {
    return this.authService.refreshToken(input.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  logout(@CurrentUser() user: AuthenticatedRequestUser): Promise<LogoutResult> {
    return this.authService.logout(user.sessionId, user.id);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  changePassword(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: changePasswordSchema }) input: ChangePasswordDto,
  ): Promise<ChangePasswordResult> {
    return this.authService.changePassword(
      user.id,
      user.sessionId,
      input.currentPassword,
      input.newPassword,
    );
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  forgotPassword(
    @Body({ schema: forgotPasswordSchema }) input: ForgotPasswordDto,
  ): Promise<ForgotPasswordResult> {
    return this.authService.forgotPassword(input.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(
    @Body({ schema: resetPasswordSchema }) input: ResetPasswordDto,
  ): Promise<ResetPasswordResult> {
    return this.authService.resetPassword(input.token, input.newPassword);
  }
}
