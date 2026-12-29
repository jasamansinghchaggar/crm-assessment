import { prisma } from "@/config/prisma.js"
import { CLOSED_STAGES, PIPELINE_STAGES } from "@/constants/lead.js"
import { SYSTEM_ROLES } from "@/constants/permissions.js"
import { Prisma } from "@/generated/prisma/client.js"
import { leadVisibilityWhere } from "@/policies/lead.policy.js"

const OPEN_STAGES = PIPELINE_STAGES.filter(
  (stage) => !CLOSED_STAGES.includes(stage)
)

function summarize(rows) {
  let count = 0
  let missingValueCount = 0
  let value = new Prisma.Decimal(0)
  for (const row of rows) {
    count += row._count._all
    missingValueCount += row._count._all - row._count.value
    value = value.plus(row._sum.value ?? 0)
  }
  return { count, missingValueCount, value: value.toFixed(2) }
}

function performance(open, closed) {
  const won = summarize(closed.filter(({ stage }) => stage === "WON"))
  const lost = summarize(closed.filter(({ stage }) => stage === "LOST"))
  const outcomes = won.count + lost.count

  return {
    won: won.count,
    lost: lost.count,
    rate: outcomes === 0 ? null : won.count / outcomes,
    closedValue: summarize(closed).value,
    openPipelineValue: summarize(open).value,
    closedByStage: {
      WON: { count: won.count, value: won.value },
      LOST: { count: lost.count, value: lost.value },
    },
  }
}

function pipelineMetrics({ count, missingValueCount, value }) {
  return { value, leadCount: count, missingValueCount }
}

export async function getDashboardReporting(actor, period) {
  const visibility = leadVisibilityWhere(actor)
  const canCompare = actor.permissions.includes("reports:read")
  const isRep = actor.role.systemKey === SYSTEM_ROLES.SALES_REP

  return prisma.$transaction(
    async (tx) => {
      const stageRows = await tx.lead.groupBy({
        by: ["stage", "assignedToId"],
        where: visibility,
        _count: { _all: true, value: true },
        _sum: { value: true },
      })
      const closed = await tx.lead.groupBy({
        by: ["stage", "assignedToId"],
        where: {
          AND: [
            visibility,
            {
              stage: { in: CLOSED_STAGES },
              closedAt: { gte: period.start, lt: period.end },
            },
          ],
        },
        _count: { _all: true, value: true },
        _sum: { value: true },
      })

      const open = stageRows.filter(({ stage }) => OPEN_STAGES.includes(stage))
      const byStatus = {}
      let total = 0
      for (const row of stageRows) {
        byStatus[row.stage] = (byStatus[row.stage] ?? 0) + row._count._all
        total += row._count._all
      }

      const overall = performance(open, closed)
      const { value, ...pipelineCounts } = pipelineMetrics(summarize(open))
      const reporting = {
        leads: { total, byStatus },
        conversion: {
          ...(period.period ? { period: period.period } : {}),
          from: period.from,
          to: period.to,
          label: period.label,
          start: period.start.toISOString(),
          end: period.end.toISOString(),
          won: overall.won,
          lost: overall.lost,
          closed: overall.won + overall.lost,
          rate: overall.rate,
        },
        pipelineValue: {
          total: value,
          ...pipelineCounts,
          byStage: Object.fromEntries(
            OPEN_STAGES.map((stage) => [
              stage,
              pipelineMetrics(
                summarize(open.filter((row) => row.stage === stage))
              ),
            ])
          ),
        },
      }

      if (isRep) {
        reporting.ownPerformance = {
          assigneeId: actor.id,
          assigneeName: actor.name,
          ...overall,
        }
      }

      if (canCompare) {
        const groups = new Map()
        for (const [kind, rows] of [
          ["open", open],
          ["closed", closed],
        ]) {
          for (const row of rows) {
            const id = row.assignedToId
            if (!groups.has(id)) groups.set(id, { open: [], closed: [] })
            groups.get(id)[kind].push(row)
          }
        }

        const assignees = await tx.user.findMany({
          where: { id: { in: [...groups.keys()].filter((id) => id !== null) } },
          select: { id: true, name: true, email: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
        })
        const representatives = assignees.map(({ id, name, email }) => ({
          assigneeId: id,
          assigneeName: name || email,
          ...performance(groups.get(id).open, groups.get(id).closed),
        }))
        if (groups.has(null)) {
          const unassigned = groups.get(null)
          representatives.push({
            assigneeId: null,
            assigneeName: null,
            ...performance(unassigned.open, unassigned.closed),
          })
        }
        reporting.performance = {
          scope: actor.role.scope,
          overall,
          representatives,
        }
      }

      return reporting
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
  )
}
