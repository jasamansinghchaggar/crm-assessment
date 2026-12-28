-- CreateEnum
CREATE TYPE "SystemRole" AS ENUM ('ADMIN', 'SALES_MANAGER', 'SALES_REP', 'VIEWER');

-- CreateEnum
CREATE TYPE "RoleScope" AS ENUM ('OWN', 'DEPARTMENT', 'ORGANIZATION');

-- AlterTable
ALTER TABLE "Role"
    ADD COLUMN "systemKey" "SystemRole",
    ADD COLUMN "scope" "RoleScope" NOT NULL DEFAULT 'OWN',
    ADD COLUMN "nameKey" TEXT;

-- Fail clearly when existing role names collide after normalisation.
DO $$
DECLARE
    conflicts TEXT;
BEGIN
    SELECT string_agg(
        format('%L (%s)', normalized_key, names),
        '; '
    )
    INTO conflicts
    FROM (
        SELECT
            lower(btrim("name")) AS normalized_key,
            string_agg("name", ', ' ORDER BY "name") AS names
        FROM "Role"
        GROUP BY lower(btrim("name"))
        HAVING count(*) > 1
    ) duplicates;

    IF conflicts IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot add unique normalised role names: conflicting existing roles: %', conflicts;
    END IF;
END $$;

-- Backfill the four built-in roles from their current names and behaviour.
UPDATE "Role"
SET "systemKey" = 'ADMIN', "scope" = 'ORGANIZATION'
WHERE "name" = 'ADMIN';

UPDATE "Role"
SET "systemKey" = 'SALES_MANAGER', "scope" = 'DEPARTMENT'
WHERE "name" = 'SALES_MANAGER';

UPDATE "Role"
SET "systemKey" = 'SALES_REP', "scope" = 'OWN'
WHERE "name" = 'SALES_REP';

UPDATE "Role"
SET "systemKey" = 'VIEWER', "scope" = 'ORGANIZATION'
WHERE "name" = 'VIEWER';

UPDATE "Role"
SET "nameKey" = lower(btrim("name"));

ALTER TABLE "Role"
    ALTER COLUMN "nameKey" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Role_nameKey_key" ON "Role"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "Role_systemKey_key" ON "Role"("systemKey");
