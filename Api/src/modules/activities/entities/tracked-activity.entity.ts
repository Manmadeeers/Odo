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
import { SavedRoute } from '../../routing/entities/saved-route.entity.js';
import { User } from '../../users/entities/user.entity.js';
import type { TrackedPoint } from '../activities.types.js';

export enum ActivityMode {
  RIDE = 'ride',
  TERRITORY = 'territory',
}

@Entity({ name: 'tracked_activities' })
@Index('uq_tracked_activities_user_client_id', ['userId', 'clientId'], {
  unique: true,
})
@Index('idx_tracked_activities_user_started_at', ['userId', 'startedAt'])
export class TrackedActivity {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_tracked_activities',
  })
  id!: string;

  @Column({ name: 'client_id', type: 'uuid' })
  clientId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'planned_route_id', type: 'uuid', nullable: true })
  plannedRouteId!: string | null;

  @Column({
    name: 'planned_route_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  plannedRouteName!: string | null;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz' })
  finishedAt!: Date;

  @Column({ name: 'duration_seconds', type: 'integer' })
  durationSeconds!: number;

  @Column({ name: 'distance_meters', type: 'integer' })
  distanceMeters!: number;

  @Column({
    type: 'enum',
    enum: ActivityMode,
    enumName: 'tracked_activities_mode_enum',
    default: ActivityMode.RIDE,
  })
  mode!: ActivityMode;

  @Column({ type: 'jsonb' })
  points!: TrackedPoint[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.trackedActivities, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_tracked_activities_user',
  })
  user!: Relation<User>;

  @ManyToOne(() => SavedRoute, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'planned_route_id',
    foreignKeyConstraintName: 'fk_tracked_activities_planned_route',
  })
  plannedRoute!: Relation<SavedRoute> | null;
}
