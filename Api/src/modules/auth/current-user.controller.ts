import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  updateProfileSchema,
  type UpdateProfileDto,
} from '../users/dto/update-profile.dto.js';
import { UsersService } from '../users/users.service.js';
import type { UserProfile } from '../users/users.types.js';
import { AccessTokenGuard } from './access-token.guard.js';
import type { AuthenticatedRequestUser } from './auth.types.js';
import { CurrentUser } from './current-user.decorator.js';

@Controller('users')
@UseGuards(AccessTokenGuard)
export class CurrentUserController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthenticatedRequestUser): Promise<UserProfile> {
    return this.usersService.getProfile(user.id);
  }

  @Patch('me')
  updateProfile(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body({ schema: updateProfileSchema }) input: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.usersService.updateProfile(user.id, input);
  }
}
