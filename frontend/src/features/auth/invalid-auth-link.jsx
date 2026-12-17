import { Link } from "react-router"

import { PageCard } from "@/components/layout/page-card"
import { buttonVariants } from "@/components/ui/button"
import { CardFooter } from "@/components/ui/card"

export function InvalidAuthLink({ title, description, to, action }) {
  return (
    <PageCard title={title} description={description}>
      <CardFooter>
        <Link to={to} className={buttonVariants({ variant: "outline" })}>
          {action}
        </Link>
      </CardFooter>
    </PageCard>
  )
}
