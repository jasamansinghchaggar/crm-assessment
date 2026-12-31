import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { requireConversationParticipant } from "@/services/chat.service.js"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"

before(async () => {
  await resetDatabase()
  await seedRoles()
})

after(closeDatabase)

test("requires membership even for admins", async () => {
  const member = await createUser()
  const outsider = await createUser({ role: "ADMIN" })
  const conversation = await prisma.conversation.create({
    data: { participants: { create: { userId: member.id } } },
  })

  const participant = await requireConversationParticipant(
    member,
    conversation.id
  )
  assert.equal(participant.userId, member.id)
  assert.equal(participant.lastReadAt, null)

  const notFound = { status: 404, code: "CONVERSATION_NOT_FOUND" }
  await assert.rejects(
    requireConversationParticipant(outsider, conversation.id),
    notFound
  )
  await assert.rejects(
    requireConversationParticipant(member, "missing-conversation"),
    notFound
  )
})
