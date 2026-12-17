import { useEffect, useRef } from "react"

import { Card, CardDescription, CardHeader } from "@/components/ui/card"

export function PageCard({ title, description, children }) {
  const heading = useRef(null)

  useEffect(() => {
    heading.current.focus({ preventScroll: true })
  }, [title])

  return (
    <Card className="w-full max-w-md [--card-spacing:--spacing(6)]">
      <CardHeader>
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-heading text-4xl leading-10 font-normal focus:outline-none"
        >
          {title}
        </h1>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children}
    </Card>
  )
}
