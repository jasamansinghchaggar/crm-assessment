import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { chatSendRateLimiter } from "@/middleware/rate-limit.js"
import { requireConversationParticipant } from "@/services/chat.service.js"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { api, loginAgent, resetRateLimits } from "./helpers/http.js"

const conversationsUrl = "/api/chat/conversations"

before(async () => {
  await resetDatabase()
  await seedRoles()
})

beforeEach(resetRateLimits)
after(closeDatabase)

function chatClient(user) {
  return loginAgent({ email: user.email })
}

function createConversation({ client, csrf }, participantIds) {
  return client
    .post(conversationsUrl)
    .set("x-csrf-token", csrf)
    .send({ participantIds })
}

function send({ client, csrf }, url, body) {
  return client.post(`${url}/messages`).set("x-csrf-token", csrf).send({ body })
}

function markRead({ client, csrf }, url, messageId) {
  return client
    .patch(`${url}/read`)
    .set("x-csrf-token", csrf)
    .send({ messageId })
}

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

test("lets a sales rep find eligible teammates without exposing the team directory", async () => {
  const actor = await createUser({ name: "Chat search caller" })
  const eligible = await createUser({ name: "Chat search Alice" })
  const granted = await createUser({ name: "Chat search Bob", role: "VIEWER" })
  const denied = await createUser({ name: "Chat search Carol" })
  await createUser({ name: "Chat search inactive", status: "INACTIVE" })
  await createUser({ name: "Chat search deleted", deletedAt: new Date() })
  const permission = await prisma.permission.findUniqueOrThrow({
    where: { name: "chat:read" },
  })
  await prisma.userPermissionOverride.createMany({
    data: [
      { userId: granted.id, permissionId: permission.id, allowed: true },
      { userId: denied.id, permissionId: permission.id, allowed: false },
    ],
  })

  const chat = await chatClient(actor)
  await chat.client.get("/api/users").expect(403)
  const url = "/api/chat/participants?q=CHAT%20SEARCH&limit=1"
  const first = await chat.client.get(url).expect(200)
  assert.deepEqual(first.body.data, {
    participants: [
      { id: eligible.id, name: eligible.name, email: eligible.email },
    ],
    hasMore: true,
  })
  const second = await chat.client.get(`${url}&page=2`).expect(200)
  assert.deepEqual(second.body.data, {
    participants: [
      { id: granted.id, name: granted.name, email: granted.email },
    ],
    hasMore: false,
  })
  await createConversation(chat, [granted.id]).expect(201)
  await createConversation(chat, [denied.id]).expect(422)
})

test("creates group conversations and lists participant inboxes and messages", async () => {
  const creator = await createUser()
  const recipient = await createUser()
  const third = await createUser()
  const sender = await chatClient(creator)
  const reader = await chatClient(recipient)
  const created = await createConversation(sender, [
    recipient.id,
    third.id,
  ]).expect(201)
  const conversation = created.body.data.conversation
  assert.deepEqual(
    conversation.participants.map(({ id }) => id).sort(),
    [creator.id, recipient.id, third.id].sort()
  )
  assert.equal(conversation.latestMessage, null)
  assert.equal(conversation.lastReadAt, null)

  const url = `${conversationsUrl}/${conversation.id}`
  const first = await send(sender, url, "  Hello  ").expect(201)
  assert.equal(first.body.data.message.body, "Hello")
  assert.equal(first.body.data.message.senderId, creator.id)

  const second = await send(reader, url, "Hi").expect(201)
  const latest = second.body.data.message
  assert.equal(latest.senderId, recipient.id)
  const page = await reader.client.get(`${url}/messages?limit=1`).expect(200)
  assert.deepEqual(page.body.data, { messages: [latest], hasMore: true })
  const older = await reader.client
    .get(`${url}/messages?page=2&limit=1`)
    .expect(200)
  assert.deepEqual(older.body.data, {
    messages: [first.body.data.message],
    hasMore: false,
  })

  const inbox = await reader.client.get(conversationsUrl).expect(200)
  assert.deepEqual(
    inbox.body.data.conversations.map(({ id }) => id),
    [conversation.id]
  )
  assert.deepEqual(inbox.body.data.conversations[0].latestMessage, latest)
  assert.equal(inbox.body.data.hasMore, false)

  const read = await markRead(reader, url, latest.id).expect(200)
  assert.deepEqual(read.body.data, {
    conversationId: conversation.id,
    lastReadAt: latest.createdAt,
  })
  const stale = await markRead(reader, url, first.body.data.message.id).expect(
    200
  )
  assert.deepEqual(stale.body.data, read.body.data)
  const updated = await reader.client.get(conversationsUrl).expect(200)
  assert.equal(updated.body.data.conversations[0].lastReadAt, latest.createdAt)
  const otherInbox = await sender.client.get(conversationsUrl).expect(200)
  assert.equal(otherInbox.body.data.conversations[0].lastReadAt, null)

  const other = await createConversation(sender, [recipient.id]).expect(201)
  const otherUrl = `${conversationsUrl}/${other.body.data.conversation.id}`
  await markRead(reader, otherUrl, latest.id).expect(404)
  const inboxPage = await reader.client
    .get(`${conversationsUrl}?limit=1`)
    .expect(200)
  assert.equal(inboxPage.body.data.hasMore, true)
  await send(sender, url, "Bump").expect(201)
  const bumped = await reader.client
    .get(`${conversationsUrl}?limit=1`)
    .expect(200)
  assert.equal(bumped.body.data.conversations[0].id, conversation.id)
})

test("enforces authentication, membership, permissions, CSRF and validation", async () => {
  const creator = await createUser()
  const recipient = await createUser()
  const viewer = await createUser({ role: "VIEWER" })
  const outsider = await chatClient(await createUser({ role: "ADMIN" }))
  const sender = await chatClient(creator)
  const observer = await chatClient(viewer)

  await api().get(conversationsUrl).expect(401)
  await observer.client.get(conversationsUrl).expect(403)
  await sender.client
    .post(conversationsUrl)
    .send({ participantIds: [recipient.id] })
    .expect(403)
  await createConversation(sender, [creator.id]).expect(422)
  await createConversation(sender, [recipient.id, recipient.id]).expect(422)
  const unavailable = await createConversation(sender, [
    recipient.id,
    viewer.id,
  ]).expect(422)
  assert.equal(unavailable.body.error.code, "CHAT_PARTICIPANT_UNAVAILABLE")
  const empty = await sender.client.get(conversationsUrl).expect(200)
  assert.deepEqual(empty.body.data.conversations, [])

  const created = await createConversation(sender, [recipient.id]).expect(201)
  const url = `${conversationsUrl}/${created.body.data.conversation.id}`
  await outsider.client.get(`${url}/messages`).expect(404)
  await send(outsider, url, "Not a member").expect(404)
  await markRead(outsider, url, "missing").expect(404)
  await sender.client.get(`${url}/messages?page=0`).expect(422)
  await sender.client
    .post(`${url}/messages`)
    .send({ body: "Hello" })
    .expect(403)
  await sender.client
    .patch(`${url}/read`)
    .send({ messageId: "missing" })
    .expect(403)
  await send(sender, url, " ").expect(422)
  await markRead(sender, url, "").expect(422)

  const permission = await prisma.permission.findUniqueOrThrow({
    where: { name: "chat:send" },
  })
  await prisma.userPermissionOverride.create({
    data: { userId: creator.id, permissionId: permission.id, allowed: false },
  })
  await sender.client.get(`${url}/messages`).expect(200)
  await createConversation(sender, [recipient.id]).expect(403)
  await send(sender, url, "Cannot send").expect(403)
})

test("limits message sends per user across conversations", async () => {
  const senderUser = await createUser()
  const recipientUser = await createUser()
  const sender = await chatClient(senderUser)
  const recipient = await chatClient(recipientUser)
  const first = await createConversation(sender, [recipientUser.id]).expect(201)
  const second = await createConversation(sender, [recipientUser.id]).expect(
    201
  )
  const firstUrl = `${conversationsUrl}/${first.body.data.conversation.id}`
  const secondUrl = `${conversationsUrl}/${second.body.data.conversation.id}`

  try {
    for (let count = 0; count < 30; count++) {
      await send(sender, firstUrl, "Message").expect(201)
    }
    const limited = await send(sender, secondUrl, "Limited").expect(429)
    assert.equal(limited.body.error.code, "RATE_LIMITED")
    await send(recipient, secondUrl, "Different user").expect(201)
  } finally {
    await chatSendRateLimiter.resetKey(senderUser.id)
    await chatSendRateLimiter.resetKey(recipientUser.id)
  }
})
