import { IconAddressBook } from "@tabler/icons-react"
import { useEffect, useRef } from "react"
import { Link } from "react-router"

import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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

function DashboardSidebar({ dashboardLabel, links, activePath }) {
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="CRM workspace"
              render={
                <Link to={links[0].path} onClick={() => setOpenMobile(false)} />
              }
            >
              <IconAddressBook aria-hidden="true" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">CRM workspace</span>
                <span className="truncate text-xs">{dashboardLabel}</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label="Dashboard navigation">
              <SidebarMenu>
                {links.map(({ path, label, icon: Icon }) => (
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
      </SidebarContent>
      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <p className="px-2 text-xs text-sidebar-foreground">CRM</p>
      </SidebarFooter>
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
              <Separator orientation="vertical" className="data-vertical:h-4" />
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
