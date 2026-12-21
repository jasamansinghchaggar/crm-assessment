import { Link } from "react-router"

import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"

export function DashboardOverview({ links }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {links.map(({ path, label, description, icon: Icon }) => (
        <Card key={path} className={"justify-between"}>
          <CardHeader>
            <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
            <h2 className="text-lg leading-7 font-medium">{label}</h2>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Link to={path} className={buttonVariants({ variant: "outline" })}>
              Open {label.toLowerCase()}
            </Link>
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}
