import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTerritoryGeometryVersion1797474000000 implements MigrationInterface {
  name = 'AddTerritoryGeometryVersion1797474000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "territories" ADD "geometry_version" smallint NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "territories" ADD CONSTRAINT "ck_territories_geometry_version" CHECK ("geometry_version" IN (1, 2))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "territories" DROP CONSTRAINT "ck_territories_geometry_version"`,
    );
    await queryRunner.query(
      `ALTER TABLE "territories" DROP COLUMN "geometry_version"`,
    );
  }
}
