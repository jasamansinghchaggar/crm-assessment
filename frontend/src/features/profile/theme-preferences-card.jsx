import { IconCheck } from "@tabler/icons-react"
import { cn } from "cn"

import { THEMES, useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"

const DARK_THEMES = new Set(["dark", "aubergine"])

function ThemePreview({ option, selected, onSelect }) {
  const isDark = DARK_THEMES.has(option.value)

  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={selected}
      aria-label={`${option.label} theme`}
      onClick={() => onSelect(option.value)}
      className={cn(
        "h-auto w-full flex-col items-stretch justify-start gap-0 rounded-xl p-0 text-left whitespace-normal"
      )}
    >
      <div
        className={cn(
          option.value,
          isDark && "dark",
          "overflow-hidden rounded-xl border-2 bg-background text-foreground transition-colors",
          selected
            ? "border-primary"
            : "border-border hover:border-muted-foreground/40"
        )}
        style={{ colorScheme: isDark ? "dark" : "light" }}
      >
        <div className="flex gap-2 p-3">
          <div className="flex w-10 shrink-0 flex-col gap-1.5 rounded-md bg-sidebar p-1.5 ring-1 ring-sidebar-border">
            <div className="h-1.5 w-full rounded-full bg-sidebar-primary/70" />
            <div className="h-1.5 w-3/4 rounded-full bg-sidebar-accent-foreground/20" />
            <div className="h-1.5 w-4/5 rounded-full bg-sidebar-accent-foreground/20" />
            <div className="mt-auto h-1.5 w-full rounded-full bg-sidebar-accent" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="h-1.5 w-16 rounded-full bg-foreground/20" />
            <div className="rounded-md bg-card p-2 ring-1 ring-border">
              <div className="h-1.5 w-10 rounded-full bg-muted-foreground/25" />
              <div className="mt-2 flex gap-1">
                <div className="h-3 w-8 rounded-sm bg-primary" />
                <div className="h-3 w-8 rounded-sm bg-secondary" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="text-sm font-medium">{option.label}</span>
        {selected && (
          <span className="flex items-center gap-1 text-xs font-medium text-primary">
            <IconCheck aria-hidden="true" className="size-3.5" />
            Selected
          </span>
        )}
      </div>
    </Button>
  )
}

export function ThemePreferencesCard({ className }) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const value = theme === "system" ? resolvedTheme : theme

  return (
    <Card className={cn("[--card-spacing:--spacing(6)]", className)}>
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Preferences</h2>
        <CardDescription>
          Choose how the CRM looks for you on this device.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-medium">Theme</p>
          <p className="text-sm text-muted-foreground">
            Select a color theme for the workspace.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {THEMES.map((option) => (
            <ThemePreview
              key={option.value}
              option={option}
              selected={value === option.value}
              onSelect={setTheme}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
