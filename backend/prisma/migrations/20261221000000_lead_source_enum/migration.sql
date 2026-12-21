-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEBSITE', 'REFERRAL', 'SOCIAL_MEDIA', 'EMAIL_CAMPAIGN', 'COLD_CALL', 'OUTBOUND', 'EVENT', 'ADVERTISEMENT', 'PARTNER', 'OTHER');

-- Normalize existing free-text values before type conversion
UPDATE "Lead"
SET "source" = CASE
  WHEN lower(trim("source")) = 'website' THEN 'WEBSITE'
  WHEN lower(trim("source")) = 'referral' THEN 'REFERRAL'
  WHEN lower(trim("source")) IN ('social media', 'social_media', 'social') THEN 'SOCIAL_MEDIA'
  WHEN lower(trim("source")) IN ('email campaign', 'email_campaign', 'email') THEN 'EMAIL_CAMPAIGN'
  WHEN lower(trim("source")) IN ('cold call', 'cold_call') THEN 'COLD_CALL'
  WHEN lower(trim("source")) = 'outbound' THEN 'OUTBOUND'
  WHEN lower(trim("source")) = 'event' THEN 'EVENT'
  WHEN lower(trim("source")) IN ('advertisement', 'ads', 'ad') THEN 'ADVERTISEMENT'
  WHEN lower(trim("source")) = 'partner' THEN 'PARTNER'
  WHEN lower(trim("source")) = 'other' THEN 'OTHER'
  WHEN "source" IS NULL OR trim("source") = '' THEN NULL
  ELSE 'OTHER'
END
WHERE "source" IS NOT NULL;

-- AlterTable
ALTER TABLE "Lead"
  ALTER COLUMN "source" TYPE "LeadSource" USING "source"::"LeadSource";
