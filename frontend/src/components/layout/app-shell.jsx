import { IconAddressBook } from "@tabler/icons-react"

import { ThemeToggle } from "@/components/layout/theme-toggle"

export function AppShell({ children }) {
  return (
    <div className="flex min-h-svh flex-col bg-sidebar">
      <header className="flex items-center justify-between border-b bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <IconAddressBook aria-hidden="true" className="size-5" />
          CRM
        </div>
        <ThemeToggle />
      </header>
      <main className="grid flex-1 place-items-center p-4 sm:p-6">
        {children}
      </main>
    </div>
  )
}
