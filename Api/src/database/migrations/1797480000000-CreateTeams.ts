import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTeams1797480000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "teams" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" citext NOT NULL CHECK (char_length("name") BETWEEN 1 AND 60),
        "admin_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_teams_admin_name" UNIQUE ("admin_id", "name")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "team_members" (
        "team_id" uuid NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        PRIMARY KEY ("team_id", "user_id")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "idx_team_members_user" ON "team_members" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "idx_users_display_name_lower" ON "users" (lower("display_name"))',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "idx_users_display_name_lower"');
    await queryRunner.query('DROP TABLE "team_members"');
    await queryRunner.query('DROP TABLE "teams"');
  }
}
