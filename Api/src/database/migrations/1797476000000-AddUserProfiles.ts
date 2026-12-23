import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserProfiles1797476000000 implements MigrationInterface {
  name = 'AddUserProfiles1797476000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "users_cycling_level_enum" AS ENUM(
        'beginner',
        'intermediate',
        'advanced',
        'professional'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "display_name" character varying(50),
      ADD COLUMN "cycling_level" "users_cycling_level_enum" NOT NULL DEFAULT 'beginner',
      ADD COLUMN "city" character varying(100),
      ADD COLUMN "bio" character varying(280)
    `);
    await queryRunner.query(`
      UPDATE "users"
      SET "display_name" = LEFT(COALESCE(NULLIF(SPLIT_PART("email", '@', 1), ''), 'Odo rider'), 50)
    `);
    await queryRunner.query(`
      ALTER TABLE "users" ALTER COLUMN "display_name" SET NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN "bio",
      DROP COLUMN "city",
      DROP COLUMN "cycling_level",
      DROP COLUMN "display_name"
    `);
    await queryRunner.query(`DROP TYPE "users_cycling_level_enum"`);
  }
}
