import {
  IconCalendarMonth,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export const MONTH_NAMES = [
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

const MONTH_SHORT_NAMES = MONTH_NAMES.map((name) => name.slice(0, 3))

const YEARS_PER_PAGE = 12

function padMonth(monthIndex) {
  return String(monthIndex + 1).padStart(2, "0")
}

function toPeriod(year, monthIndex) {
  return `${year}-${padMonth(monthIndex)}`
}

function currentIstPeriod() {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  return toPeriod(istNow.getUTCFullYear(), istNow.getUTCMonth())
}

function parsePeriod(period) {
  const [year, month] = period.split("-").map(Number)
  return { year, month: month - 1 }
}

function firstYearOfPage(year) {
  return Math.floor(year / YEARS_PER_PAGE) * YEARS_PER_PAGE
}

export function MonthPicker({ id, value, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState("months")
  const selected = parsePeriod(value)
  const [viewYear, setViewYear] = useState(selected.year)
  const [yearPageStart, setYearPageStart] = useState(
    firstYearOfPage(selected.year)
  )
  const latestPeriod = currentIstPeriod()

  function handleOpenChange(nextOpen) {
    setOpen(nextOpen)
    if (nextOpen) {
      setView("months")
      setViewYear(selected.year)
      setYearPageStart(firstYearOfPage(selected.year))
    }
  }

  function handleSelectMonth(monthIndex) {
    onChange(toPeriod(viewYear, monthIndex))
    setOpen(false)
  }

  function handleSelectYear(year) {
    setViewYear(year)
    setView("months")
  }

  function handleStep(direction) {
    if (view === "years") {
      setYearPageStart((start) => start + direction * YEARS_PER_PAGE)
    } else {
      setViewYear((year) => year + direction)
    }
  }

  const years = Array.from(
    { length: YEARS_PER_PAGE },
    (_, index) => yearPageStart + index
  )

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            className="w-full justify-between font-normal"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <IconCalendarMonth
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          {MONTH_NAMES[selected.month]} {selected.year}
        </span>
        <IconChevronDown
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={view === "years" ? "Previous years" : "Previous year"}
            onClick={() => handleStep(-1)}
          >
            <IconChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={
              view === "years"
                ? "Show months"
                : `Choose year, currently ${viewYear}`
            }
            onClick={() =>
              setView((current) => (current === "years" ? "months" : "years"))
            }
            className="font-medium tabular-nums"
          >
            {view === "years"
              ? `${yearPageStart} – ${yearPageStart + YEARS_PER_PAGE - 1}`
              : viewYear}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={view === "years" ? "Next years" : "Next year"}
            onClick={() => handleStep(1)}
          >
            <IconChevronRight aria-hidden="true" />
          </Button>
        </div>

        {view === "months" ? (
          <div
            role="group"
            aria-label={`Months in ${viewYear}`}
            className="grid grid-cols-3 gap-1"
          >
            {MONTH_SHORT_NAMES.map((label, monthIndex) => {
              const period = toPeriod(viewYear, monthIndex)
              const isSelected = period === value
              const isLatest = period === latestPeriod
              const isFuture = period > latestPeriod
              const isDisabled = isFuture

              return (
                <Button
                  key={label}
                  type="button"
                  size="sm"
                  variant={isSelected ? "default" : "ghost"}
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  aria-label={`${MONTH_NAMES[monthIndex]} ${viewYear}`}
                  onClick={() => handleSelectMonth(monthIndex)}
                  className={
                    !isSelected && isLatest ? "ring-1 ring-ring" : undefined
                  }
                >
                  {label}
                </Button>
              )
            })}
          </div>
        ) : (
          <div
            role="group"
            aria-label={`Years ${yearPageStart} to ${
              yearPageStart + YEARS_PER_PAGE - 1
            }`}
            className="grid grid-cols-3 gap-1"
          >
            {years.map((year) => {
              const isSelected = year === selected.year
              return (
                <Button
                  key={year}
                  type="button"
                  size="sm"
                  variant={isSelected ? "default" : "ghost"}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectYear(year)}
                  className="tabular-nums"
                >
                  {year}
                </Button>
              )
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
