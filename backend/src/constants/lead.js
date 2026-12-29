export const PIPELINE_STAGES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
]

export const CLOSED_STAGES = ["WON", "LOST"]

export const LEAD_SOURCES = [
  "WEBSITE",
  "REFERRAL",
  "SOCIAL_MEDIA",
  "EMAIL_CAMPAIGN",
  "COLD_CALL",
  "OUTBOUND",
  "EVENT",
  "ADVERTISEMENT",
  "PARTNER",
  "OTHER",
]

export const INTERACTION_TYPES = ["CALL", "MEETING", "FOLLOW_UP", "NOTE"]

export const LEAD_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "value",
  "contactName",
  "stage",
]
