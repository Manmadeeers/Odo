import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import type { RouteLocation } from '../routing.types.js';

export enum SavedRouteStatus {
  PLANNED = 'planned',
  COMPLETED = 'completed',
}

@Entity({ name: 'saved_routes' })
@Index('idx_saved_routes_user_created_at', ['userId', 'createdAt'])
@Index('idx_saved_routes_shared_at', ['sharedAt'], {
  where: '"is_shared" = true',
})
export class SavedRoute {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_saved_routes',
  })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'jsonb' })
  locations!: RouteLocation[];

  @Column({ name: 'distance_meters', type: 'integer' })
  distanceMeters!: number;

  @Column({ name: 'duration_seconds', type: 'integer' })
  durationSeconds!: number;

  @Column({ name: 'encoded_polylines', type: 'jsonb' })
  encodedPolylines!: string[];

  @Column({
    type: 'varchar',
    length: 20,
    default: SavedRouteStatus.PLANNED,
  })
  status!: SavedRouteStatus;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'is_shared', type: 'boolean', default: false })
  isShared!: boolean;

  @Column({ name: 'shared_at', type: 'timestamptz', nullable: true })
  sharedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.savedRoutes, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_saved_routes_user',
  })
  user!: Relation<User>;
}
