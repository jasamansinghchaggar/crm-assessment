let io

export function setRealtimeServer(server) {
  io = server
}

export function getRealtimeServer() {
  return io
}

export function sessionRoom(sessionId) {
  return `session:${sessionId}`
}

export function disconnectSessionSockets(sessionId) {
  io?.in(sessionRoom(sessionId)).disconnectSockets(true)
}
