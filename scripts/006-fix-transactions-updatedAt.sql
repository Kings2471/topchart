-- Ensure updatedAt in transactions never violates NOT NULL

ALTER TABLE "transactions"
  ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;

UPDATE "transactions"
SET "updatedAt" = CURRENT_TIMESTAMP
WHERE "updatedAt" IS NULL;

