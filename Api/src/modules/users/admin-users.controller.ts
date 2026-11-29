import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../auth/access-token.guard.js';
import type { AuthenticatedRequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  updateUserRoleSchema,
  type UpdateUserRoleDto,
} from './dto/update-user-role.dto.js';
import { UserRole } from './entities/user.entity.js';
import { UsersService } from './users.service.js';
import type { DeleteUserResult, ManagedUser } from './users.types.js';

@Controller('admin/users')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(): Promise<ManagedUser[]> {
    return this.usersService.findAll();
  }

  @Patch(':id/role')
  updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actingUser: AuthenticatedRequestUser,
    @Body({ schema: updateUserRoleSchema }) input: UpdateUserRoleDto,
  ): Promise<ManagedUser> {
    return this.usersService.updateRole(id, input.role, actingUser.id);
  }

  @Delete(':id')
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actingUser: AuthenticatedRequestUser,
  ): Promise<DeleteUserResult> {
    return this.usersService.delete(id, actingUser.id);
  }
}
