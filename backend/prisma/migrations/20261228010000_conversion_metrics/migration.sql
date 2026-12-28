-- Repair closed-stage leads whose closedAt was never set. Only repair a lead
-- when its most recent stage-history entry transitions to its current WON/LOST
-- stage, so the timestamp reflects a reliable closing event. Leads without a
-- matching latest stage-history entry are left untouched and remain excluded
-- from conversion metrics because they have no trustworthy closing timestamp.
WITH latest_stage_event AS (
    SELECT DISTINCT ON ("leadId")
        "leadId",
        "toStage",
        "createdAt"
    FROM "LeadStageHistory"
    ORDER BY "leadId", "createdAt" DESC, "id" DESC
)
UPDATE "Lead" AS lead
SET "closedAt" = event."createdAt"
FROM latest_stage_event AS event
WHERE lead."id" = event."leadId"
  AND lead."stage" IN ('WON', 'LOST')
  AND lead."closedAt" IS NULL
  AND event."toStage" = lead."stage";

-- Conversion queries filter by closed stage and closedAt range, then by the
-- caller's assignee scope. These support organisation/department scans and
-- own-record scans respectively.
CREATE INDEX "Lead_stage_closedAt_idx" ON "Lead"("stage", "closedAt");
CREATE INDEX "Lead_assignedToId_stage_closedAt_idx" ON "Lead"("assignedToId", "stage", "closedAt");
