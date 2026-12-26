import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMonthlyGoals1797479000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "monthly_goals" (
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "month" varchar(7) NOT NULL,
        "pace_seconds_per_km" integer CHECK ("pace_seconds_per_km" BETWEEN 1 AND 59999),
        "speed_kmh" double precision CHECK ("speed_kmh" > 0 AND "speed_kmh" <= 1000),
        "distance_km" double precision CHECK ("distance_km" > 0 AND "distance_km" <= 100000),
        PRIMARY KEY ("user_id", "month")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "monthly_goals"');
  }
}
