CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "leadId" TEXT NOT NULL,
    "responsibleUserId" TEXT NOT NULL,
    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FollowUp_completedAt_dueAt_idx" ON "FollowUp"("completedAt", "dueAt");
CREATE INDEX "FollowUp_leadId_dueAt_idx" ON "FollowUp"("leadId", "dueAt");
CREATE INDEX "FollowUp_responsibleUserId_completedAt_dueAt_idx" ON "FollowUp"("responsibleUserId", "completedAt", "dueAt");

ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_responsibleUserId_fkey" FOREIGN KEY ("responsibleUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "name", "description", "updatedAt") VALUES
    ('followups_read', 'followups:read', 'View follow-ups', CURRENT_TIMESTAMP),
    ('followups_create', 'followups:create', 'Schedule follow-ups', CURRENT_TIMESTAMP),
    ('followups_update', 'followups:update', 'Reschedule and complete follow-ups', CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT r."id" || '_' || p."id", r."id", p."id"
FROM "Role" r CROSS JOIN "Permission" p
WHERE p."name" IN ('followups:read', 'followups:create', 'followups:update')
AND (r."systemKey" IN ('ADMIN', 'SALES_MANAGER', 'SALES_REP')
     OR (r."systemKey" = 'VIEWER' AND p."name" = 'followups:read'))
ON CONFLICT DO NOTHING;
