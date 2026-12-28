const scopeLabels = new Map([
  ["OWN", "Own records"],
  ["DEPARTMENT", "Department"],
  ["ORGANIZATION", "Organization"],
])

export function roleType(role) {
  return role.isSystem
    ? { label: "Built-in", variant: "secondary" }
    : { label: "Custom", variant: "outline" }
}

export function roleScope(role) {
  return scopeLabels.get(role.scope) ?? role.scope
}

export function summarizePermissions(names = [], max = 3) {
  return {
    shown: names.slice(0, max),
    hidden: Math.max(names.length - max, 0),
  }
}
