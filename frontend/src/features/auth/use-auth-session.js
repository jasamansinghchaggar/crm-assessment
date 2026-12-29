import { useCallback, useEffect, useState } from "react"

import {
  resetPassword,
  restoreSession,
  signIn,
  signOut,
  startDemo,
  switchDemoRole,
} from "@/lib/auth"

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

  const clearSession = useCallback(() => {
    setSession({ loading: false, user: null, error: "" })
  }, [])

  const applyUser = useCallback((updates) => {
    setSession((current) =>
      current.user ? { ...current, user: { ...current.user, ...updates } } : current
    )
  }, [])

  async function handleSignIn(values) {
    const user = await signIn(values)
    setSession({ loading: false, user, error: "" })
  }

  async function handleStartDemo() {
    const user = await startDemo()
    setSession({ loading: false, user, error: "" })
  }

  async function handleSwitchDemoRole(role) {
    try {
      const user = await switchDemoRole(role)
      setSession({ loading: false, user, error: "" })
    } catch (error) {
      if (error.status === 401) clearSession()
      throw error
    }
  }

  async function handleSignOut() {
    await signOut()
    clearSession()
  }

  async function handlePasswordReset(values) {
    await resetPassword(values)
    clearSession()
  }

  return {
    ...session,
    signIn: handleSignIn,
    startDemo: handleStartDemo,
    switchDemoRole: handleSwitchDemoRole,
    signOut: handleSignOut,
    resetPassword: handlePasswordReset,
    clearSession,
    applyUser,
  }
}
