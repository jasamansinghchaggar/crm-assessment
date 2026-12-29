import { useCallback, useEffect, useMemo, useState } from "react"
import {
  IconPlus,
  IconSortAscending,
  IconSortDescending,
} from "@tabler/icons-react"
import { Link, useNavigate } from "react-router"

import { notify } from "@/components/ui/toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { LeadFormSheet } from "@/features/leads/lead-form"
import {
  formatDate,
  leadSortItems,
  sourceItems,
  sourceLabel,
  stageBadge,
  stageItems,
  userLabel,
} from "@/features/leads/lead-display"
import { LeadAmount } from "@/features/leads/lead-amount"
import { loadAssignees, loadLeads } from "@/features/leads/leads-api"
import {
  LeadListState,
  LeadPagination,
} from "@/features/leads/leads-list-controls"
import { useLeadData } from "@/features/leads/use-lead-data"

const ALL = "all"
const UNASSIGNED = "unassigned"

function useDebounced(value, delay = 400) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}

function FilterSelect({ id, label, value, onChange, items }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <Select items={items} value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {items.map(({ label: itemLabel, value: itemValue }) => (
              <SelectItem key={itemValue} value={itemValue}>
                {itemLabel}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export function LeadsList({ home, permissions, onSessionEnded }) {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(null)

  const [searchInput, setSearchInput] = useState("")
  const [stage, setStage] = useState(ALL)
  const [source, setSource] = useState(ALL)
  const [assignee, setAssignee] = useState(ALL)
  const [sort, setSort] = useState("createdAt")
  const [order, setOrder] = useState("desc")

  const q = useDebounced(searchInput).trim().slice(0, 120)

  const canCreate = permissions.includes("leads:create")
  const canUpdate = permissions.includes("leads:update")
  const canAssign = permissions.includes("leads:assign")

  const loadFilterAssignees = useCallback(
    (signal) =>
      canAssign ? loadAssignees(signal) : Promise.resolve({ assignees: [] }),
    [canAssign]
  )
  const assigneeInput = useMemo(() => ({}), [])
  const assigneeResult = useLeadData(loadFilterAssignees, {
    input: assigneeInput,
    version: retry,
    onSessionEnded,
  })

  const input = useMemo(
    () => ({
      page,
      q: q || undefined,
      stage: stage === ALL ? undefined : stage,
      source: source === ALL ? undefined : source,
      assignedToId:
        assignee === ALL || assignee === UNASSIGNED ? undefined : assignee,
      unassigned: assignee === UNASSIGNED ? true : undefined,
      sort,
      order,
    }),
    [page, q, stage, source, assignee, sort, order]
  )
  const result = useLeadData(loadLeads, {
    input,
    version: retry,
    onSessionEnded,
  })
  const leads = result?.data?.leads
  const hasMore = result?.data?.hasMore

  function resetPage() {
    setPage(1)
  }

  function refresh() {
    setRetry((value) => value + 1)
  }

  function handleSaved(saved) {
    notify(
      editing
        ? `${saved.contactName} updated.`
        : `${saved.contactName} created and added to the pipeline.`
    )
    setCreating(false)
    setEditing(null)
    refresh()
  }

  const stageFilterItems = [{ label: "All stages", value: ALL }, ...stageItems]
  const sourceFilterItems = [
    { label: "All sources", value: ALL },
    ...sourceItems,
  ]
  const assigneeItems = [
    { label: "All leads", value: ALL },
    { label: "Unassigned", value: UNASSIGNED },
    ...(assigneeResult?.data?.assignees ?? []).map((assigneeOption) => ({
      label: assigneeOption.name || assigneeOption.email,
      value: assigneeOption.id,
    })),
  ]

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Leads</h2>
        <CardDescription>
          Search, qualify and assign leads across the pipeline.
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button
              onClick={() => {
                setCreating(true)
              }}
            >
              <IconPlus aria-hidden="true" /> New lead
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-56 flex-1 flex-col gap-1">
            <Label htmlFor="lead-search" className="text-sm font-medium">
              Search
            </Label>
            <Input
              id="lead-search"
              type="search"
              placeholder="Name, email, phone, company…"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value)
                resetPage()
              }}
            />
          </div>
          <FilterSelect
            id="lead-source-filter"
            label="Source"
            value={source}
            onChange={(value) => {
              setSource(value)
              resetPage()
            }}
            items={sourceFilterItems}
          />
          <FilterSelect
            id="lead-stage-filter"
            label="Stage"
            value={stage}
            onChange={(value) => {
              setStage(value)
              resetPage()
            }}
            items={stageFilterItems}
          />
          <FilterSelect
            id="lead-assignee-filter"
            label="Assignee"
            value={assignee}
            onChange={(value) => {
              setAssignee(value)
              resetPage()
            }}
            items={assigneeItems}
          />
          <FilterSelect
            id="lead-sort"
            label="Sort by"
            value={sort}
            onChange={(value) => {
              setSort(value)
              resetPage()
            }}
            items={leadSortItems}
          />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Order</span>
            <Button
              variant="outline"
              className="w-44 justify-start gap-2"
              aria-label={`Sort order: ${order === "desc" ? "descending" : "ascending"}. Switch to ${order === "desc" ? "ascending" : "descending"}.`}
              onClick={() => {
                setOrder((value) => (value === "desc" ? "asc" : "desc"))
                resetPage()
              }}
            >
              {order === "desc" ? (
                <IconSortDescending aria-hidden="true" />
              ) : (
                <IconSortAscending aria-hidden="true" />
              )}
              {order === "desc" ? "Descending" : "Ascending"}
            </Button>
          </div>
        </div>
        <LeadListState
          result={result}
          empty="No leads match these filters."
          retry={refresh}
        >
          {leads?.length > 0 && (
            <div className="overflow-x-auto">
              <Table aria-label="Leads">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Contact</TableHead>
                    <TableHead scope="col">Company</TableHead>
                    <TableHead scope="col">Stage</TableHead>
                    <TableHead scope="col">Value</TableHead>
                    <TableHead scope="col">Assignee</TableHead>
                    <TableHead scope="col">Source</TableHead>
                    <TableHead scope="col">Updated</TableHead>
                    {canUpdate && <TableHead scope="col">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => {
                    const stageStyle = stageBadge(lead.stage)
                    const leadPath = `${home}/leads/${lead.id}`
                    return (
                      <TableRow
                        key={lead.id}
                        className="cursor-pointer"
                        onClick={(event) => {
                          if (
                            event.target.closest(
                              "a, button, input, select, textarea, label"
                            )
                          ) {
                            return
                          }
                          navigate(leadPath)
                        }}
                      >
                        <TableCell>
                          <Link
                            to={leadPath}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {lead.contactName}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {lead.email || lead.phone || "—"}
                          </div>
                        </TableCell>
                        <TableCell>{lead.company || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={stageStyle.className}
                          >
                            {stageStyle.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          <LeadAmount value={lead.value} />
                        </TableCell>
                        <TableCell>{userLabel(lead.assignedTo)}</TableCell>
                        <TableCell>{sourceLabel(lead.source)}</TableCell>
                        <TableCell>{formatDate(lead.updatedAt)}</TableCell>
                        {canUpdate && (
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`Edit ${lead.contactName}`}
                              onClick={() => {
                                setEditing(lead)
                              }}
                            >
                              Edit
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </LeadListState>
      </CardContent>
      {(page > 1 || hasMore) && (
        <CardFooter>
          <LeadPagination
            label="Lead pages"
            page={page}
            setPage={setPage}
            hasMore={hasMore}
          />
        </CardFooter>
      )}
      <LeadFormSheet
        open={creating || Boolean(editing)}
        lead={editing}
        canAssign={canAssign}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
        onSaved={handleSaved}
        onSessionEnded={onSessionEnded}
      />
    </Card>
  )
}
