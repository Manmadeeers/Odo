import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity.js';
import type { DeleteUserResult, ManagedUser } from './users.types.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  create(
    email: string,
    passwordHash: string,
    manager?: EntityManager,
  ): Promise<User> {
    const repository = manager?.getRepository(User) ?? this.usersRepository;
    return repository.save(
      repository.create({
        email,
        passwordHash,
        emailVerifiedAt: null,
        role: UserRole.USER,
      }),
    );
  }

  findByEmailForAuthentication(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ email });
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.usersRepository.update({ id }, { passwordHash });
  }

  async findAll(): Promise<ManagedUser[]> {
    const users = await this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });
    return users.map((user) => this.toManagedUser(user));
  }

  async updateRole(
    id: string,
    role: UserRole,
    actingUserId: string,
  ): Promise<ManagedUser> {
    if (id === actingUserId) {
      throw new BadRequestException('Admins cannot change their own role');
    }

    const result = await this.usersRepository.update({ id }, { role });
    if (!result.affected) {
      throw new NotFoundException('User not found');
    }

    const user = await this.usersRepository.findOneByOrFail({ id });
    return this.toManagedUser(user);
  }

  async delete(id: string, actingUserId: string): Promise<DeleteUserResult> {
    if (id === actingUserId) {
      throw new BadRequestException('Admins cannot delete their own account');
    }

    const result = await this.usersRepository.delete({ id });
    if (!result.affected) {
      throw new NotFoundException('User not found');
    }

    return { message: 'User deleted' };
  }

  private toManagedUser(user: User): ManagedUser {
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
