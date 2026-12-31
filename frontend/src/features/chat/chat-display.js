export function conversationTitle(conversation, userId) {
  const teammates = conversation.participants.filter(({ id }) => id !== userId)
  const names = teammates
    .slice(0, 2)
    .map(({ name }) => name?.trim() || "Teammate")
  if (!names.length) return "Conversation"
  const extra = teammates.length - names.length
  return names.join(", ") + (extra ? ` +${extra}` : "")
}

export function isUnread(message, lastReadAt, userId) {
  return Boolean(
    message &&
    message.senderId !== userId &&
    (!lastReadAt || message.createdAt > lastReadAt)
  )
}
