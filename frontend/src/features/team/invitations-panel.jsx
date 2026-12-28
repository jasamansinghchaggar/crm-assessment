import { useState } from "react"

import { notify } from "@/components/ui/toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { AuthFormError } from "@/features/auth/auth-form-fields"
import { InviteForm } from "@/features/team/invite-form"
import {
  loadAssignableRoles,
  loadInvitations,
  resendInvitation,
  revokeInvitation,
  sendInvitation,
} from "@/features/team/team-api"
import { roleLabel, teamStatus } from "@/features/team/team-display"
import {
  TeamListState,
  TeamPagination,
} from "@/features/team/team-list-controls"
import { useTeamData } from "@/features/team/use-team-data"

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})

function InvitationsTable({ invitations, pending, onResend, onRevoke }) {
  return (
    <Table aria-label="Invitation history">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Email</TableHead>
          <TableHead scope="col">Role</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">Expires</TableHead>
          <TableHead scope="col">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invitations.map((invitation) => {
          const { label, variant } = teamStatus(invitation.status)
          return (
            <TableRow key={invitation.id}>
              <TableCell>{invitation.email}</TableCell>
              <TableCell>{roleLabel(invitation.role)}</TableCell>
              <TableCell>
                <Badge variant={variant}>{label}</Badge>
              </TableCell>
              <TableCell>
                <time dateTime={invitation.expiresAt}>
                  {dateFormat.format(new Date(invitation.expiresAt))}
                </time>
              </TableCell>
              <TableCell>
                {(invitation.canResend || invitation.canRevoke) && (
                  <div className="flex flex-wrap gap-2">
                    {invitation.canResend && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!pending}
                        aria-label={`Resend invitation to ${invitation.email}`}
                        onClick={() => onResend(invitation)}
                      >
                        {pending === invitation.id ? "Resending…" : "Resend"}
                      </Button>
                    )}
                    {invitation.canRevoke && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={!!pending}
                        aria-label={`Revoke invitation for ${invitation.email}`}
                        onClick={() => onRevoke(invitation)}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                )}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export function InvitationsPanel({ onSessionEnded }) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [rolesVersion, setRolesVersion] = useState(0)
  const [pending, setPending] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [revoking, setRevoking] = useState(null)
  const roles = useTeamData(loadAssignableRoles, {
    version: rolesVersion,
    onSessionEnded,
  })
  const invitations = useTeamData(loadInvitations, {
    page,
    version,
    onSessionEnded,
  })

  function refresh() {
    setPage(1)
    setVersion((value) => value + 1)
  }

  async function mutate(id, operation, successMessage) {
    setPending(id)
    setActionError(null)
    try {
      await operation()
      notify(successMessage)
      refresh()
    } catch (error) {
      if (error.status === 401) onSessionEnded()
      if (
        error.code === "ROLE_NOT_ALLOWED" ||
        error.code === "ROLE_NOT_FOUND"
      ) {
        setRolesVersion((value) => value + 1)
      }
      if (error.status === 409 || error.status === 502 || error.status === 503)
        refresh()
      throw error
    } finally {
      setPending(null)
    }
  }

  function invite(values) {
    return mutate(
      "send",
      () => sendInvitation(values),
      `Invitation sent to ${values.email}.`
    )
  }

  async function resend({ id, email }) {
    try {
      await mutate(
        id,
        () => resendInvitation(id),
        `Invitation resent to ${email}.`
      )
    } catch (error) {
      setActionError(error)
    }
  }

  async function confirmRevoke() {
    if (!revoking) return
    try {
      await mutate(
        revoking.id,
        () => revokeInvitation(revoking.id),
        `Invitation for ${revoking.email} revoked.`
      )
      setRevoking(null)
    } catch (error) {
      setActionError(error)
    }
  }

  const rows = invitations?.data?.invitations
  const eligibleRoles = roles?.data?.roles

  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader>
          <h2 className="font-heading text-2xl leading-8">Invite a teammate</h2>
          <CardDescription>
            Send an invitation link with a role you can assign.
          </CardDescription>
        </CardHeader>
        {eligibleRoles?.length > 0 ? (
          <InviteForm
            roles={eligibleRoles}
            onInvite={invite}
            pending={!!pending}
          />
        ) : (
          <CardContent>
            <TeamListState
              result={roles}
              empty="No eligible roles found."
              retry={() => setRolesVersion((value) => value + 1)}
            />
          </CardContent>
        )}
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <h2 className="font-heading text-2xl leading-8">
            Invitation history
          </h2>
          <CardDescription>
            Review invitation status and resend a link when needed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AuthFormError error={actionError} />
          <TeamListState
            result={invitations}
            empty="No invitations found."
            retry={() => setVersion((value) => value + 1)}
          >
            {rows?.length > 0 && (
              <InvitationsTable
                invitations={rows}
                pending={pending}
                onResend={resend}
                onRevoke={setRevoking}
              />
            )}
          </TeamListState>
        </CardContent>
        {(page > 1 || invitations?.data?.hasMore) && (
          <CardFooter>
            <TeamPagination
              label="Invitation pages"
              page={page}
              setPage={setPage}
              hasMore={invitations?.data?.hasMore}
            />
          </CardFooter>
        )}
      </Card>

      <AlertDialog
        open={!!revoking}
        onOpenChange={(open) => {
          if (!open && !pending) setRevoking(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              {revoking
                ? `This will revoke the invitation for ${revoking.email}. The invite link will stop working immediately.`
                : "This will revoke the selected invitation."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!!pending}
              onClick={confirmRevoke}
            >
              {pending === revoking?.id ? "Revoking…" : "Revoke invitation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
