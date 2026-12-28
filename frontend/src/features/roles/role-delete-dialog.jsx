import { Link } from "react-router"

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
import { AuthFormError } from "@/features/auth/auth-form-fields"

function countLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`
}

export function RoleDeleteDialog({
  role,
  permissions = [],
  home = "/dashboard",
  pending = false,
  error,
  onCancel,
  onConfirm,
}) {
  if (!role) return null

  const blocked = error?.code === "ROLE_IN_USE"
  const userCount = error?.details?.userCount ?? role.userCount ?? 0
  const invitationCount =
    error?.details?.pendingInvitationCount ?? role.pendingInvitationCount ?? 0
  const canViewTeam = permissions.includes("users:read")
  const canViewInvitations = permissions.includes("users:invite")

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete role?</AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? `The role "${role.name}" is still in use and cannot be deleted yet.`
              : `Deleting "${role.name}" permanently removes the role. Users and invitations that still reference it must be updated first.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            {countLabel(userCount, "assigned user", "assigned users")} ·{" "}
            {countLabel(
              invitationCount,
              "pending invitation",
              "pending invitations"
            )}
          </p>
          {blocked && (
            <>
              <AuthFormError error={error} />
              <p>
                Reassign the {countLabel(userCount, "user", "users")} and remove
                the {countLabel(invitationCount, "invitation", "invitations")}{" "}
                listed above, then delete the role again.
              </p>
              {(canViewTeam || canViewInvitations) && (
                <p className="flex flex-wrap gap-3">
                  {canViewTeam && (
                    <Link className="underline" to={`${home}/team`}>
                      Open team directory
                    </Link>
                  )}
                  {canViewInvitations && (
                    <Link className="underline" to={`${home}/invitations`}>
                      Open invitations
                    </Link>
                  )}
                </p>
              )}
            </>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={onConfirm}>
            {pending ? "Deleting…" : "Delete role"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
