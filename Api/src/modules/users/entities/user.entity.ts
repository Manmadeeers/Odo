import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { AuthSession } from '../../auth/entities/auth-session.entity.js';
import { UserIdentity } from '../../auth/entities/user-identity.entity.js';
import { SavedRoute } from '../../routing/entities/saved-route.entity.js';
import { TrackedActivity } from '../../activities/entities/tracked-activity.entity.js';
import { Territory } from '../../territories/entities/territory.entity.js';

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
}

export enum CyclingLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  PROFESSIONAL = 'professional',
}

export enum BikeType {
  ROAD = 'road',
  MOUNTAIN = 'mountain',
  GRAVEL = 'gravel',
  CITY = 'city',
  HYBRID = 'hybrid',
  TOURING = 'touring',
  ELECTRIC = 'electric',
  BMX = 'bmx',
  OTHER = 'other',
}

@Entity({ name: 'users' })
@Index('uq_users_email', ['email'], { unique: true })
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_users' })
  id!: string;

  @Column({ type: 'citext' })
  email!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 50 })
  displayName!: string;

  @Column({
    name: 'cycling_level',
    type: 'enum',
    enum: CyclingLevel,
    enumName: 'users_cycling_level_enum',
    default: CyclingLevel.BEGINNER,
  })
  cyclingLevel!: CyclingLevel;

  @Column({
    name: 'bike_type',
    type: 'enum',
    enum: BikeType,
    enumName: 'users_bike_type_enum',
    nullable: true,
  })
  bikeType!: BikeType | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: 280, nullable: true })
  bio!: string | null;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  passwordHash!: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'users_role_enum',
    default: UserRole.USER,
  })
  role!: UserRole;

  @Column({
    name: 'territory_color',
    type: 'varchar',
    length: 7,
    nullable: true,
    unique: true,
  })
  territoryColor!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => AuthSession, (session) => session.user)
  sessions!: Relation<AuthSession[]>;

  @OneToMany(() => UserIdentity, (identity) => identity.user)
  identities!: Relation<UserIdentity[]>;

  @OneToMany(() => SavedRoute, (route) => route.user)
  savedRoutes!: Relation<SavedRoute[]>;

  @OneToMany(() => TrackedActivity, (activity) => activity.user)
  trackedActivities!: Relation<TrackedActivity[]>;

  @OneToMany(() => Territory, (territory) => territory.user)
  territories!: Relation<Territory[]>;
}
