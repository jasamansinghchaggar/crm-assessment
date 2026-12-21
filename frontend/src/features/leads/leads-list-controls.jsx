import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { AuthFormError } from "@/features/auth/auth-form-fields"

export function LeadListState({ result, retry, empty, children }) {
  if (!result) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner aria-hidden="true" /> Loading leads…
      </p>
    )
  }
  if (result.error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <AuthFormError error={result.error} />
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      </div>
    )
  }

  return (
    children || (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{empty}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    )
  )
}

export function LeadPagination({ label, page, setPage, hasMore }) {
  if (page === 1 && !hasMore) return null

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </Button>
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Page {page}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!hasMore}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </nav>
  )
}
