import { Link } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { buttonVariants } from "@/components/ui/button"
import { CardFooter } from "@/components/ui/card"

export function ForgotPasswordPage() {
  return (
    <PageCard
      title="Forgot password?"
      description="Password recovery is not available yet. Contact your CRM administrator for help."
    >
      <CardFooter>
        <Link to="/login" className={buttonVariants({ variant: "outline" })}>
          Back to sign in
        </Link>
      </CardFooter>
    </PageCard>
  )
}
