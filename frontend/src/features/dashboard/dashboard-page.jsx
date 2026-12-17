import { Link } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { buttonVariants } from "@/components/ui/button"
import { CardContent, CardFooter } from "@/components/ui/card"
import { SignOutAction } from "@/features/auth/sign-out-action"
import { securityPath } from "@/features/security/security-route"

export function DashboardPage({ user, dashboard, onSignOut }) {
  const title = dashboard ? `${dashboard.label} dashboard` : "Access denied"
  const description = dashboard
    ? "You're signed in."
    : "Your account role does not have access to a CRM dashboard. Contact your CRM administrator for help."

  return (
    <PageCard title={title} description={description}>
      {dashboard && (
        <CardContent>
          <dl className="grid gap-4">
            <div className="grid gap-1">
              <dt className="text-sm font-medium">Account</dt>
              <dd className="wrap-anywhere">
                {user.name?.trim() || user.email}
              </dd>
            </div>
            <div className="grid gap-1">
              <dt className="text-sm font-medium">Role</dt>
              <dd>{dashboard.label}</dd>
            </div>
          </dl>
        </CardContent>
      )}
      <CardFooter className="flex-col items-start gap-4">
        <Link
          to={securityPath}
          className={buttonVariants({ variant: "outline" })}
        >
          Account security
        </Link>
        <SignOutAction onSignOut={onSignOut} />
      </CardFooter>
    </PageCard>
  )
}
