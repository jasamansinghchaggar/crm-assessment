import { IconAddressBook } from "@tabler/icons-react"
import { useEffect, useRef } from "react"
import { Link } from "react-router"

import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { SignOutAction } from "@/features/auth/sign-out-action"

function groupLinks(links) {
  const groups = []

  for (const link of links) {
    const label = link.group ?? "Workspace"
    const existing = groups.find((group) => group.label === label)

    if (existing) existing.items.push(link)
    else groups.push({ label, items: [link] })
  }

  return groups
}

function DashboardSidebar({ dashboardLabel, links, activePath }) {
  const { setOpenMobile } = useSidebar()
  const groups = groupLinks(links)

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="CRM workspace"
              className="group-data-[collapsible=icon]:justify-center"
              render={
                <Link
                  to={links[0].path}
                  aria-label="CRM workspace"
                  onClick={() => setOpenMobile(false)}
                />
              }
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <IconAddressBook aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold">CRM workspace</span>
                <span className="truncate text-xs">{dashboardLabel}</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <nav aria-label={`${group.label} navigation`}>
                <SidebarMenu>
                  {group.items.map(({ path, label, icon: Icon }) => (
                    <SidebarMenuItem key={path}>
                      <SidebarMenuButton
                        isActive={path === activePath}
                        tooltip={label}
                        render={
                          <Link
                            to={path}
                            aria-current={
                              path === activePath ? "page" : undefined
                            }
                            onClick={() => setOpenMobile(false)}
                          />
                        }
                      >
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

export function DashboardLayout({
  dashboardLabel,
  links,
  activePath,
  title,
  description,
  onSignOut,
  children,
}) {
  const heading = useRef(null)
  useEffect(() => {
    heading.current.focus({ preventScroll: true })
  }, [activePath])

  return (
    <TooltipProvider>
      <SidebarProvider>
        <DashboardSidebar
          dashboardLabel={dashboardLabel}
          links={links}
          activePath={activePath}
        />
        <SidebarInset className="min-w-0">
          <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <Separator
                orientation="vertical"
                aria-hidden="true"
                className="bg-muted-foreground/35 data-vertical:h-4 data-vertical:self-center"
              />
              <span className="text-sm font-medium">{dashboardLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle />
              <SignOutAction onSignOut={onSignOut} />
            </div>
          </header>
          <section className="flex w-full max-w-6xl min-w-0 flex-col gap-6 self-center p-4 sm:p-6">
            <div className="flex flex-col gap-2">
              <h1
                ref={heading}
                tabIndex={-1}
                className="font-heading text-4xl leading-10 font-normal focus:outline-none"
              >
                {title}
              </h1>
              <p className="wrap-anywhere text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
          </section>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
