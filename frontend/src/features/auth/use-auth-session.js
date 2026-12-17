import { useEffect, useState } from "react"

import { resetPassword, restoreSession, signIn, signOut } from "@/lib/auth"

export function useAuthSession() {
  const [session, setSession] = useState({
    loading: true,
    user: null,
    error: "",
  })

  useEffect(() => {
    let active = true

    restoreSession().then(
      (user) => {
        if (active) setSession({ loading: false, user, error: "" })
      },
      (error) => {
        if (active) {
          setSession({
            loading: false,
            user: null,
            error: `Could not restore your session. ${error.message}`,
          })
        }
      }
    )

    return () => {
      active = false
    }
  }, [])

  async function handleSignIn(values) {
    const user = await signIn(values)
    setSession({ loading: false, user, error: "" })
  }

  async function handleSignOut() {
    await signOut()
    setSession({ loading: false, user: null, error: "" })
  }

  async function handlePasswordReset(values) {
    await resetPassword(values)
    setSession({ loading: false, user: null, error: "" })
  }

  return {
    ...session,
    signIn: handleSignIn,
    signOut: handleSignOut,
    resetPassword: handlePasswordReset,
  }
}
