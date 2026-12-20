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

export const IdentityProvider = {
  GOOGLE: 'google',
} as const;

export type IdentityProvider =
  (typeof IdentityProvider)[keyof typeof IdentityProvider];

@Entity({ name: 'user_identities' })
@Index('uq_user_identities_provider_subject', ['provider', 'subject'], {
  unique: true,
})
@Index('uq_user_identities_user_provider', ['userId', 'provider'], {
  unique: true,
})
@Index('idx_user_identities_user_id', ['userId'])
export class UserIdentity {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_user_identities',
  })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 32 })
  provider!: IdentityProvider;

  @Column({ type: 'varchar', length: 255 })
  subject!: string;

  @ManyToOne(() => User, (user) => user.identities, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_user_identities_user',
  })
  user!: Relation<User>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
