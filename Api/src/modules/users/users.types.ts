import type {
  BikeType,
  CyclingLevel,
  UserRole,
} from './entities/user.entity.js';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  cyclingLevel: CyclingLevel;
  bikeType: BikeType | null;
  city: string | null;
  bio: string | null;
}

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
