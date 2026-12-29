import { prisma } from "@/config/prisma.js"
import { DEMO_ACCOUNTS } from "@/constants/demo.js"
import { seedRolesAndPermissions } from "@/services/seed.service.js"

export async function seedDemoFixtures() {
  await seedRolesAndPermissions()
  await prisma.$transaction(async (tx) => {
    const departments = {}
    for (const name of ["Demo Sales", "Demo Partnerships"]) {
      departments[name] = await tx.department.upsert({
        where: { name },
        update: {},
        create: { name },
      })
    }

    const users = {}
    const now = new Date()
    for (const [systemKey, account] of Object.entries(DEMO_ACCOUNTS)) {
      const role = await tx.role.findUniqueOrThrow({ where: { systemKey } })
      users[systemKey] = await tx.user.upsert({
        where: { email: account.email },
        update: {},
        create: {
          ...account,
          roleId: role.id,
          status: "ACTIVE",
          emailVerifiedAt: now,
          departmentId: departments["Demo Sales"].id,
        },
      })
    }

    const otherRep = await tx.user.upsert({
      where: { email: "partnerships@crm-demo.invalid" },
      update: {},
      create: {
        email: "partnerships@crm-demo.invalid",
        name: "Ira Das",
        roleId: users.SALES_REP.roleId,
        status: "ACTIVE",
        emailVerifiedAt: now,
        departmentId: departments["Demo Partnerships"].id,
      },
    })

    const leads = [
      {
        id: "demo-lead-open",
        contactName: "Anika Shah",
        company: "Marigold Studio",
        stage: "PROPOSAL",
        value: "125000.50",
        assignedToId: users.SALES_REP.id,
      },
      {
        id: "demo-lead-won",
        contactName: "Nikhil Jain",
        company: "Juniper Graphics",
        stage: "WON",
        value: "48000.00",
        closedAt: now,
        assignedToId: users.SALES_REP.id,
      },
      {
        id: "demo-lead-unassigned",
        contactName: "Riya Verma",
        company: "Copper Leaf Goods",
        stage: "NEW",
      },
      {
        id: "demo-lead-partnership",
        contactName: "Arjun Bose",
        company: "Blue Banyan Trading",
        stage: "QUALIFIED",
        value: "75000.00",
        assignedToId: otherRep.id,
      },
    ]
    for (const lead of leads) {
      await tx.lead.upsert({
        where: { id: lead.id },
        update: {},
        create: {
          ...lead,
          email: `${lead.id}@example.invalid`,
          createdById: users.ADMIN.id,
        },
      })
    }

    const leadId = leads[0].id
    const authorId = users.SALES_REP.id
    await tx.interaction.upsert({
      where: { id: "demo-interaction-note" },
      update: {},
      create: {
        id: "demo-interaction-note",
        leadId,
        authorId,
        type: "NOTE",
        description: "The customer asked for a revised proposal next week.",
        occurredAt: now,
      },
    })
    await tx.followUp.upsert({
      where: { id: "demo-follow-up-proposal" },
      update: {},
      create: {
        id: "demo-follow-up-proposal",
        leadId,
        responsibleUserId: authorId,
        title: "Share the revised proposal",
        dueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      },
    })
  })
}
