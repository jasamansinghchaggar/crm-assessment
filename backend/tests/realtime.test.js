import assert from "node:assert/strict"
import { once } from "node:events"
import { createServer } from "node:http"
import { after, afterEach, before, beforeEach, test } from "node:test"
import { io as connectSocket } from "socket.io-client"
import app from "@/app.js"
import { env } from "@/config/env.js"
import { initRealtime } from "@/realtime/index.js"
import {
  closeDatabase,
  createUser,
  prisma,
  resetDatabase,
  seedRoles,
} from "./helpers/database.js"
import { loginAgent, resetRateLimits } from "./helpers/http.js"

const conversations = "/api/chat/conversations"
const clients = new Set()
let realtime
let url

before(async () => {
  await resetDatabase()
  await seedRoles()
  const server = createServer(app)
  realtime = initRealtime(server)
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  url = `http://127.0.0.1:${server.address().port}`
})

beforeEach(resetRateLimits)

afterEach(() => {
  for (const client of clients) client.close()
  clients.clear()
})

after(async () => {
  await realtime?.close()
  await closeDatabase()
})

function socketClient(
  accessToken,
  { origin = env.FRONTEND_ORIGIN, transport = "websocket" } = {}
) {
  const socket = connectSocket(url, {
    transports: [transport],
    reconnection: false,
    autoConnect: false,
    extraHeaders: {
      Origin: origin,
      ...(accessToken && { Cookie: `access_token=${accessToken}` }),
    },
  })
  clients.add(socket)
  return socket
}

function waitFor(socket, event) {
  return once(socket, event, { signal: AbortSignal.timeout(4000) })
}

async function openSocket(accessToken, options) {
  const socket = socketClient(accessToken, options)
  const connected = waitFor(socket, "connect")
  socket.connect()
  await connected
  return socket
}

async function connectError(accessToken, options) {
  const socket = socketClient(accessToken, options)
  const rejected = waitFor(socket, "connect_error")
  socket.connect()
  const [error] = await rejected
  return error
}

function login(user) {
  return loginAgent({ email: user.email })
}

async function createConversation({ client, csrf }, ...participantIds) {
  const response = await client
    .post(conversations)
    .set("x-csrf-token", csrf)
    .send({ participantIds })
    .expect(201)
  return response.body.data.conversation.id
}

async function sendMessage({ client, csrf }, conversationId, body) {
  const response = await client
    .post(`${conversations}/${conversationId}/messages`)
    .set("x-csrf-token", csrf)
    .send({ body })
    .expect(201)
  return response.body.data.message
}

test("uses the HTTP server and rejects untrusted, unauthenticated and unauthorized socket connections", async () => {
  const health = await fetch(`${url}/api/health`)
  assert.equal(health.status, 200)
  const member = await createUser()
  const { accessToken } = await login(member)
  await openSocket(accessToken)
  await openSocket(accessToken, { transport: "polling" })

  for (const transport of ["websocket", "polling"]) {
    const error = await connectError(accessToken, {
      origin: "https://untrusted.example",
      transport,
    })
    assert.equal(error.data, undefined)
  }

  assert.equal((await connectError()).data.code, "UNAUTHENTICATED")
  assert.equal((await connectError("invalid")).data.code, "UNAUTHENTICATED")

  const viewer = await login(await createUser({ role: "VIEWER" }))
  assert.equal((await connectError(viewer.accessToken)).data.code, "FORBIDDEN")

  await prisma.session.updateMany({
    where: { userId: member.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  })
  assert.equal((await connectError(accessToken)).data.code, "UNAUTHENTICATED")
})

test("publishes committed changes only to current members and syncs read state across the reader's devices", async () => {
  const author = await createUser()
  const recipient = await createUser()
  const outsider = await createUser({ role: "ADMIN" })
  const authorLogin = await login(author)
  const recipientLogin = await login(recipient)
  const outsiderLogin = await login(outsider)
  const recipientSocket = await openSocket(recipientLogin.accessToken)
  const secondDevice = await openSocket(recipientLogin.accessToken)
  const outsiderSocket = await openSocket(outsiderLogin.accessToken)
  const authorSocket = await openSocket(authorLogin.accessToken)

  const outsiderMessages = []
  const authorReads = []
  outsiderSocket.on("message:new", ({ message }) =>
    outsiderMessages.push(message)
  )
  authorSocket.on("message:read", (marker) => authorReads.push(marker))

  const created = waitFor(recipientSocket, "conversation:updated")
  const id = await createConversation(authorLogin, recipient.id)
  assert.deepEqual(await created, [{ conversationId: id }])

  const received = waitFor(recipientSocket, "message:new")
  const message = await sendMessage(authorLogin, id, "Hello")
  assert.deepEqual(await received, [{ message }])
  assert.equal(
    (await prisma.message.findUnique({ where: { id: message.id } })).body,
    "Hello"
  )

  const read = waitFor(secondDevice, "message:read")
  await recipientLogin.client
    .patch(`${conversations}/${id}/read`)
    .set("x-csrf-token", recipientLogin.csrf)
    .send({ messageId: message.id })
    .expect(200)
  assert.deepEqual(await read, [
    { conversationId: id, lastReadAt: message.createdAt },
  ])

  const shared = await createConversation(
    authorLogin,
    recipient.id,
    outsider.id
  )
  const recipientMessages = []
  recipientSocket.on("message:new", ({ message }) =>
    recipientMessages.push(message)
  )
  const denied = await prisma.permission.findUniqueOrThrow({
    where: { name: "chat:read" },
  })
  await prisma.userPermissionOverride.create({
    data: { userId: recipient.id, permissionId: denied.id, allowed: false },
  })
  const outsiderReceived = waitFor(outsiderSocket, "message:new")
  const authorReceived = waitFor(authorSocket, "message:new")
  const visible = await sendMessage(authorLogin, shared, "Shared message")
  assert.deepEqual(await outsiderReceived, [{ message: visible }])
  assert.deepEqual(await authorReceived, [{ message: visible }])
  assert.deepEqual(outsiderMessages, [visible])
  assert.deepEqual(recipientMessages, [])
  assert.deepEqual(authorReads, [])
})

test("revokes sockets by session on revoke and logout, and all sessions on logout-all", async () => {
  const user = await createUser()
  const primary = await login(user)
  const other = await login(user)
  const a = await openSocket(primary.accessToken)
  const b = await openSocket(other.accessToken)

  const sessions = await other.client.get("/api/auth/sessions").expect(200)
  const otherSession = sessions.body.data.sessions.find(
    ({ current }) => current
  )
  const revoked = waitFor(b, "disconnect")
  await primary.client
    .delete(`/api/auth/sessions/${otherSession.id}`)
    .set("x-csrf-token", primary.csrf)
    .expect(200)
  assert.equal((await revoked)[0], "io server disconnect")
  assert.equal(a.connected, true)
  assert.equal(
    (await connectError(other.accessToken)).data.code,
    "UNAUTHENTICATED"
  )

  const loggedOut = waitFor(a, "disconnect")
  await primary.client
    .post("/api/auth/logout")
    .set("x-csrf-token", primary.csrf)
    .expect(200)
  assert.equal((await loggedOut)[0], "io server disconnect")

  const next = await login(user)
  const last = await login(user)
  const c = await openSocket(next.accessToken)
  const d = await openSocket(last.accessToken)
  const ended = Promise.all([
    waitFor(c, "disconnect"),
    waitFor(d, "disconnect"),
  ])
  await next.client
    .post("/api/auth/logout-all")
    .set("x-csrf-token", next.csrf)
    .expect(200)
  assert.deepEqual(
    (await ended).map(([reason]) => reason),
    ["io server disconnect", "io server disconnect"]
  )
})

test("disconnects an open socket when its session expires", async () => {
  const user = await createUser()
  const { accessToken } = await login(user)
  await prisma.session.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(Date.now() + 1000) },
  })
  const socket = await openSocket(accessToken)
  assert.equal((await waitFor(socket, "disconnect"))[0], "io server disconnect")
})
