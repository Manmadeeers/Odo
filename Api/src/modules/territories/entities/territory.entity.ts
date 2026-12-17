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
import { TrackedActivity } from '../../activities/entities/tracked-activity.entity.js';
import { User } from '../../users/entities/user.entity.js';

@Entity({ name: 'territories' })
@Index('uq_territories_activity_id', ['activityId'], { unique: true })
@Index('idx_territories_user_captured_at', ['userId', 'capturedAt'])
export class Territory {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_territories',
  })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'activity_id', type: 'uuid' })
  activityId!: string;

  @Column({ type: 'jsonb' })
  coordinates!: number[][];

  @Column({ name: 'area_square_meters', type: 'integer' })
  areaSquareMeters!: number;

  @Column({ name: 'geometry_version', type: 'smallint', default: 1 })
  geometryVersion!: number;

  @Column({ name: 'captured_at', type: 'timestamptz' })
  capturedAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.territories, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_territories_user',
  })
  user!: Relation<User>;

  @ManyToOne(() => TrackedActivity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'activity_id',
    foreignKeyConstraintName: 'fk_territories_activity',
  })
  activity!: Relation<TrackedActivity>;
}
