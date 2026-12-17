import { IconAddressBook, IconMoon, IconSun } from "@tabler/icons-react"
import { useEffect, useRef, useState } from "react"
import { Link, Navigate, Route, Routes } from "react-router"

import { LoginForm } from "@/components/login-form"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { restoreSession, signIn, signOut } from "@/lib/auth"

function AuthCard({ title, description, children }) {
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

function SignedIn({ user, onSignOut }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function handleSignOut() {
    setPending(true)
    setError("")
    try {
      await onSignOut()
    } catch (error) {
      setError(`Could not sign out. ${error.message}`)
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthCard
      title="You’re signed in"
      description={`Signed in as ${user.email}.`}
    >
      <CardFooter className="flex-col items-start gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        )}
        <Button variant="outline" onClick={handleSignOut} disabled={pending}>
          {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
          {pending ? "Signing out…" : "Sign out"}
        </Button>
      </CardFooter>
    </AuthCard>
  )
}

function App() {
  const { setTheme } = useTheme()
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

  return (
    <div className="flex min-h-svh flex-col bg-sidebar">
      <header className="flex items-center justify-between border-b bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <IconAddressBook aria-hidden="true" className="size-5" />
          CRM
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Toggle color theme"
          onClick={() =>
            setTheme(
              document.documentElement.classList.contains("dark")
                ? "light"
                : "dark"
            )
          }
        >
          <IconSun aria-hidden="true" className="hidden dark:block" />
          <IconMoon aria-hidden="true" className="dark:hidden" />
        </Button>
      </header>
      <main className="grid flex-1 place-items-center p-4 sm:p-6">
        {session.loading ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Spinner aria-hidden="true" /> Checking your session…
          </p>
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                session.user ? (
                  <SignedIn user={session.user} onSignOut={handleSignOut} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/login"
              element={
                session.user ? (
                  <Navigate to="/" replace />
                ) : (
                  <AuthCard
                    title="Sign in"
                    description="Use your work email to access the CRM."
                  >
                    <LoginForm
                      onSignIn={handleSignIn}
                      restoreError={session.error}
                    />
                  </AuthCard>
                )
              }
            />
            <Route
              path="/forgot-password"
              element={
                <AuthCard
                  title="Forgot password?"
                  description="Password recovery is not available yet. Contact your CRM administrator for help."
                >
                  <CardFooter>
                    <Link
                      to="/login"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Back to sign in
                    </Link>
                  </CardFooter>
                </AuthCard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </div>
  )
}

export default App
