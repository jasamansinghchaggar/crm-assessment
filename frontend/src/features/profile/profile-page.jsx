import { ProfileDetailsCard } from "@/features/profile/profile-details-card"
import { ProfileFormCard } from "@/features/profile/profile-form-card"
import { ThemePreferencesCard } from "@/features/profile/theme-preferences-card"

export const profilePath = "/settings/profile"

export function ProfilePage({ user, onUserUpdated, onSessionEnded }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <ProfileFormCard
        user={user}
        onUserUpdated={onUserUpdated}
        onSessionEnded={onSessionEnded}
      />
      <ProfileDetailsCard user={user} />
      <ThemePreferencesCard className="md:col-span-2" />
    </div>
  )
}
