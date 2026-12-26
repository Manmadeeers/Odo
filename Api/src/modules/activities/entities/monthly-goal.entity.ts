import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

@Entity('monthly_goals')
export class MonthlyGoal {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ type: 'varchar', length: 7 })
  month!: string;

  @Column({ name: 'pace_seconds_per_km', type: 'integer', nullable: true })
  paceSecondsPerKm!: number | null;

  @Column({ name: 'speed_kmh', type: 'double precision', nullable: true })
  speedKmh!: number | null;

  @Column({ name: 'distance_km', type: 'double precision', nullable: true })
  distanceKm!: number | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;
}
