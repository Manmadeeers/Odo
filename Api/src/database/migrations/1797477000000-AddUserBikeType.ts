import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserBikeType1797477000000 implements MigrationInterface {
  name = 'AddUserBikeType1797477000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "users_bike_type_enum" AS ENUM(
        'road',
        'mountain',
        'gravel',
        'city',
        'hybrid',
        'touring',
        'electric',
        'bmx',
        'other'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "bike_type" "users_bike_type_enum"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "bike_type"`);
    await queryRunner.query(`DROP TYPE "users_bike_type_enum"`);
  }
}
