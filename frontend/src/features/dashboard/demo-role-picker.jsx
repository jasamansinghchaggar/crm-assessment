import { useState } from "react"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getRoleDashboard } from "@/features/dashboard/dashboard-roles"

const roles = ["ADMIN", "SALES_MANAGER", "SALES_REP", "VIEWER"].map((value) => ({
  value,
  label: getRoleDashboard(value).label,
}))

export function DemoRolePicker({ role, onSwitch }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function select(value) {
    if (!value || value === role || pending) return

    setPending(true)
    setError("")
    try {
      await onSwitch(value)
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Label htmlFor="demo-role">Demo role</Label>
        <Select items={roles} value={role} onValueChange={select} disabled={pending}>
          <SelectTrigger id="demo-role" aria-busy={pending}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map(({ value, label }) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
