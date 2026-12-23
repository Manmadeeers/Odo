import type { Repository } from 'typeorm';
import {
  BikeType,
  CyclingLevel,
  User,
  UserRole,
} from './entities/user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('creates a synchronized profile with sensible defaults', async () => {
    const create = vi.fn((user: User) => user);
    const save = vi.fn((user: User) => Promise.resolve(user));
    const repository = { create, save } as unknown as Repository<User>;

    const user = await new UsersService(repository).create(
      'alex@example.com',
      'hashed-password',
    );

    expect(create).toHaveBeenCalledWith({
      email: 'alex@example.com',
      displayName: 'alex',
      cyclingLevel: CyclingLevel.BEGINNER,
      bikeType: null,
      city: null,
      bio: null,
      passwordHash: 'hashed-password',
      role: UserRole.USER,
    });
    expect(user.displayName).toBe('alex');
  });

  it('updates and returns the current user profile', async () => {
    const user = {
      id: 'user-1',
      email: 'alex@example.com',
      role: UserRole.USER,
      displayName: 'alex',
      cyclingLevel: CyclingLevel.BEGINNER,
      bikeType: null,
      city: null,
      bio: null,
    } as User;
    const findOneBy = vi.fn().mockResolvedValue(user);
    const save = vi.fn((updated: User) => Promise.resolve(updated));
    const repository = { findOneBy, save } as unknown as Repository<User>;

    const profile = await new UsersService(repository).updateProfile('user-1', {
      displayName: 'Alex Rider',
      cyclingLevel: CyclingLevel.ADVANCED,
      bikeType: BikeType.GRAVEL,
      city: 'Minsk',
      bio: 'Weekend gravel explorer.',
    });

    expect(findOneBy).toHaveBeenCalledWith({ id: 'user-1' });
    expect(save).toHaveBeenCalledWith(user);
    expect(profile).toEqual({
      id: 'user-1',
      email: 'alex@example.com',
      role: UserRole.USER,
      displayName: 'Alex Rider',
      cyclingLevel: CyclingLevel.ADVANCED,
      bikeType: BikeType.GRAVEL,
      city: 'Minsk',
      bio: 'Weekend gravel explorer.',
    });
  });
});
