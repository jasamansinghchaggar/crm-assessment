const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function utcMonthStart(year, monthIndex) {
  const date = new Date(0)
  date.setUTCFullYear(year, monthIndex, 1)
  date.setUTCHours(0, 0, 0, 0)
  return date
}

function parseMonth(period) {
  const [rawYear, rawMonth] = period.split("-")
  return { year: Number(rawYear), monthIndex: Number(rawMonth) - 1 }
}

function formatPeriod(year, monthIndex) {
  return `${String(year).padStart(4, "0")}-${String(monthIndex + 1).padStart(2, "0")}`
}

function monthLabel(year, monthIndex) {
  return `${MONTH_NAMES[monthIndex]} ${year}`
}

export function resolveIstMonthPeriod(query = {}, now = new Date()) {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS)
  const current = formatPeriod(istNow.getUTCFullYear(), istNow.getUTCMonth())

  const from = query.from ?? query.period ?? current
  const to = query.to ?? query.period ?? from

  const startMonth = parseMonth(from)
  const endMonth = parseMonth(to)

  const start = new Date(
    utcMonthStart(startMonth.year, startMonth.monthIndex).getTime() -
      IST_OFFSET_MS
  )
  const end = new Date(
    utcMonthStart(endMonth.year, endMonth.monthIndex + 1).getTime() -
      IST_OFFSET_MS
  )

  const label =
    from === to
      ? `${monthLabel(startMonth.year, startMonth.monthIndex)} IST`
      : `${monthLabel(startMonth.year, startMonth.monthIndex)} – ${monthLabel(endMonth.year, endMonth.monthIndex)} IST`

  return {
    period: from === to ? from : undefined,
    from,
    to,
    label,
    start,
    end,
  }
}
