import type { UserRole } from './entities/user.entity.js';

export interface ManagedUser {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeleteUserResult {
  message: 'User deleted';
}
