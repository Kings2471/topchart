-- Ensure wallets.updatedAt never violates NOT NULL

ALTER TABLE "wallets"
  ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;

UPDATE "wallets"
SET "updatedAt" = CURRENT_TIMESTAMP
WHERE "updatedAt" IS NULL;

