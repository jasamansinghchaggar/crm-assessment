import { IconPalette } from "@tabler/icons-react"

import { THEMES, useTheme } from "@/components/theme-provider"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const THEME_SWATCHES = {
  light: "bg-[oklch(0.966_0.005_106.5)]",
  dark: "bg-[oklch(0.228_0.013_107.4)]",
  lavender: "bg-[oklch(0.9329_0.0230_308.19)]",
  aubergine: "bg-[oklch(0.3048_0.0406_302.82)]",
}

function ThemeSwatch({ theme }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3 shrink-0 rounded-full border border-border ${THEME_SWATCHES[theme] ?? ""}`}
    />
  )
}

const LIGHT_THEMES = THEMES.filter((theme) =>
  ["light", "lavender"].includes(theme.value)
)
const DARK_THEMES = THEMES.filter((theme) =>
  ["dark", "aubergine"].includes(theme.value)
)

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const value = theme === "system" ? resolvedTheme : theme

  return (
    <Select value={value} onValueChange={setTheme}>
      <SelectTrigger
        aria-label="Color theme"
        size="sm"
        className="w-auto min-w-0 gap-2"
      >
        <IconPalette aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="hidden sm:inline-flex">
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup className="p-0">
          <SelectLabel>Light</SelectLabel>
          {LIGHT_THEMES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <ThemeSwatch theme={option.value} />
              <span>{option.label}</span>
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup className="p-0">
          <SelectLabel>Dark</SelectLabel>
          {DARK_THEMES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <ThemeSwatch theme={option.value} />
              <span>{option.label}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
