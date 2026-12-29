import { leadValue } from "@/features/leads/lead-display"

export function LeadAmount({ value }) {
  const amount = leadValue(value)
  const decimalIndex = amount.lastIndexOf(".")

  if (decimalIndex === -1) return amount

  return (
    <span>
      {amount.slice(0, decimalIndex)}
      <span className="text-[0.7em] font-light">{amount.slice(decimalIndex)}</span>
    </span>
  )
}
