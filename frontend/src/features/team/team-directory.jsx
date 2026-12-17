import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { loadTeam } from "@/features/team/team-api"
import { roleLabel, teamStatus } from "@/features/team/team-display"
import {
  TeamListState,
  TeamPagination,
} from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

export function TeamDirectory({ onSessionEnded }) {
  const [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const result = useTeamData(loadTeam, { page, version: retry, onSessionEnded })
  const users = result?.data?.users
  const hasMore = result?.data?.hasMore

  return (
    <Card className="min-w-0">
      <CardHeader>
        <h2 className="font-heading text-2xl leading-8">Team directory</h2>
        <CardDescription>
          View CRM members, roles, and account status.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <TeamListState
          result={result}
          empty="No team members found."
          retry={() => setRetry((value) => value + 1)}
        >
          {users?.length > 0 && (
            <Table aria-label="Team directory">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Name</TableHead>
                  <TableHead scope="col">Email</TableHead>
                  <TableHead scope="col">Role</TableHead>
                  <TableHead scope="col">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const { label, variant } = teamStatus(user.status)
                  return (
                    <TableRow key={user.id}>
                      <TableCell>{user.name || "—"}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{roleLabel(user.role)}</TableCell>
                      <TableCell>
                        <Badge variant={variant}>{label}</Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </TeamListState>
      </CardContent>
      {(page > 1 || hasMore) && (
        <CardFooter>
          <TeamPagination
            label="Team directory pages"
            page={page}
            setPage={setPage}
            hasMore={hasMore}
          />
        </CardFooter>
      )}
    </Card>
  )
}
