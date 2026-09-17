-- CreateEnum
CREATE TYPE "PrimaryStruggle" AS ENUM ('PROCRASTINATION', 'INCONSISTENT_ENERGY', 'DEADLINE_ANXIETY', 'EXECUTIVE_DYSFUNCTION', 'OTHER');

-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN     "primaryStruggle" "PrimaryStruggle";
