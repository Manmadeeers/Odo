import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExternalUserIdentities1797475000000 implements MigrationInterface {
  name = 'AddExternalUserIdentities1797475000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL
    `);
    await queryRunner.query(`
      CREATE TABLE "user_identities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "provider" character varying(32) NOT NULL,
        "subject" character varying(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_user_identities" PRIMARY KEY ("id"),
        CONSTRAINT "fk_user_identities_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_user_identities_provider_subject"
      ON "user_identities" ("provider", "subject")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_user_identities_user_provider"
      ON "user_identities" ("user_id", "provider")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_user_identities_user_id"
      ON "user_identities" ("user_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."idx_user_identities_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_user_identities_user_provider"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_user_identities_provider_subject"`,
    );
    await queryRunner.query(`DROP TABLE "user_identities"`);
    await queryRunner.query(`
      UPDATE "users" SET "password_hash" = '!' WHERE "password_hash" IS NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL
    `);
  }
}
