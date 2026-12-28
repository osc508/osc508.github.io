# `ActionDetail`

```typescript
type ActionDetail =
  | { name: Exclude<ActionName, "custom" | "set_value" | "set_selection"> }
    | { name: "custom"; customId: number }
    | { name: "set_value"; value?: string; num?: number }
  | { name: "set_selection"; selection: Selection }
```

_Not described yet._
