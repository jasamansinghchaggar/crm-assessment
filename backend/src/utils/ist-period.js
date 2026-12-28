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

export function resolveIstMonthPeriod(period, now = new Date()) {
  let year
  let monthIndex

  if (period) {
    const [rawYear, rawMonth] = period.split("-")
    year = Number(rawYear)
    monthIndex = Number(rawMonth) - 1
  } else {
    const istNow = new Date(now.getTime() + IST_OFFSET_MS)
    year = istNow.getUTCFullYear()
    monthIndex = istNow.getUTCMonth()
  }

  const start = new Date(
    utcMonthStart(year, monthIndex).getTime() - IST_OFFSET_MS
  )
  const end = new Date(
    utcMonthStart(year, monthIndex + 1).getTime() - IST_OFFSET_MS
  )
  const paddedYear = String(year).padStart(4, "0")
  const paddedMonth = String(monthIndex + 1).padStart(2, "0")

  return {
    period: `${paddedYear}-${paddedMonth}`,
    label: `${MONTH_NAMES[monthIndex]} ${paddedYear} IST`,
    start,
    end,
  }
}
