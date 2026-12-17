import { IconAddressBook, IconMoon, IconSun } from "@tabler/icons-react"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"

export function AppShell({ children }) {
  const { setTheme } = useTheme()

  return (
    <div className="flex min-h-svh flex-col bg-sidebar">
      <header className="flex items-center justify-between border-b bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <IconAddressBook aria-hidden="true" className="size-5" />
          CRM
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Toggle color theme"
          onClick={() =>
            setTheme(
              document.documentElement.classList.contains("dark")
                ? "light"
                : "dark"
            )
          }
        >
          <IconSun aria-hidden="true" className="hidden dark:block" />
          <IconMoon aria-hidden="true" className="dark:hidden" />
        </Button>
      </header>
      <main className="grid flex-1 place-items-center p-4 sm:p-6">
        {children}
      </main>
    </div>
  )
}
