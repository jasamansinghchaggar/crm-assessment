import { ProfileDetailsCard } from "@/features/profile/profile-details-card"
import { ProfileFormCard } from "@/features/profile/profile-form-card"

export const profilePath = "/settings/profile"

export function ProfilePage({ user, onUserUpdated, onSessionEnded }) {
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <ProfileFormCard
        user={user}
        onUserUpdated={onUserUpdated}
        onSessionEnded={onSessionEnded}
      />
      <ProfileDetailsCard user={user} />
    </div>
  )
}
