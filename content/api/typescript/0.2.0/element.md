# `Element`

```typescript
interface Element {
    key?: string
  role: Role
  label?: string
  value?: string
  description?: string
  placeholder?: string
  lang?: string
    actions?: readonly Exclude<ActionName, "custom">[]
  customActions?: readonly CustomAction[]
    selected?: boolean
  checked?: boolean | "mixed"
  expanded?: boolean
  pressed?: boolean
  busy?: boolean
  disabled?: boolean
  required?: boolean
  invalid?: boolean
    protected?: boolean
  multiline?: boolean
  multiselectable?: boolean
  readonly?: boolean
  num?: number
  min?: number
  max?: number
  step?: number
    pos?: number
  size?: number
  level?: number
  rows?: number
  cols?: number
    row?: number
  col?: number
  live?: Live
  selection?: Selection
  bounds?: Bounds
    labelledBy?: readonly string[]
  describedBy?: readonly string[]
  controls?: readonly string[]
  activeDescendant?: string
  children?: readonly Element[]
}
```

One control and what's inside it (§7.3). Fields left out aren't sent.

## Fields

### `key`

```typescript
key?: string
```

Names the element, and has to be the same from one tree to the next for the terminal to see it as the same
element. Use something that belongs to the thing shown, such as a file's path, rather than its row. Keys are
unique in the whole tree. An element with no key is named after its parent and its place in it, and so is one whose
key is already taken.

### `role`

```typescript
role: Role
```

_Not described yet._

### `label`

```typescript
label?: string
```

_Not described yet._

### `value`

```typescript
value?: string
```

_Not described yet._

### `description`

```typescript
description?: string
```

_Not described yet._

### `placeholder`

```typescript
placeholder?: string
```

_Not described yet._

### `lang`

```typescript
lang?: string
```

_Not described yet._

### `actions`

```typescript
actions?: readonly Exclude<ActionName, "custom">[]
```

Actions the element accepts. The terminal offers no others.

### `customActions`

```typescript
customActions?: readonly CustomAction[]
```

_Not described yet._

### `selected`

```typescript
selected?: boolean
```

`false` says the element can be selected but isn't, which is different from leaving it out.

### `checked`

```typescript
checked?: boolean | "mixed"
```

_Not described yet._

### `expanded`

```typescript
expanded?: boolean
```

_Not described yet._

### `pressed`

```typescript
pressed?: boolean
```

_Not described yet._

### `busy`

```typescript
busy?: boolean
```

_Not described yet._

### `disabled`

```typescript
disabled?: boolean
```

_Not described yet._

### `required`

```typescript
required?: boolean
```

_Not described yet._

### `invalid`

```typescript
invalid?: boolean
```

_Not described yet._

### `protected`

```typescript
protected?: boolean
```

A secret. Its value is never sent (§12.3).

### `multiline`

```typescript
multiline?: boolean
```

_Not described yet._

### `multiselectable`

```typescript
multiselectable?: boolean
```

_Not described yet._

### `readonly`

```typescript
readonly?: boolean
```

_Not described yet._

### `num`

```typescript
num?: number
```

_Not described yet._

### `min`

```typescript
min?: number
```

_Not described yet._

### `max`

```typescript
max?: number
```

_Not described yet._

### `step`

```typescript
step?: number
```

_Not described yet._

### `pos`

```typescript
pos?: number
```

1-based. `size` may be more than the elements present, for long lists that only include what's on screen.

### `size`

```typescript
size?: number
```

_Not described yet._

### `level`

```typescript
level?: number
```

_Not described yet._

### `rows`

```typescript
rows?: number
```

_Not described yet._

### `cols`

```typescript
cols?: number
```

_Not described yet._

### `row`

```typescript
row?: number
```

0-based, like `col`.

### `col`

```typescript
col?: number
```

_Not described yet._

### `live`

```typescript
live?: Live
```

_Not described yet._

### `selection`

```typescript
selection?: Selection
```

_Not described yet._

### `bounds`

```typescript
bounds?: Bounds
```

_Not described yet._

### `labelledBy`

```typescript
labelledBy?: readonly string[]
```

Keys of other elements in the tree.

### `describedBy`

```typescript
describedBy?: readonly string[]
```

_Not described yet._

### `controls`

```typescript
controls?: readonly string[]
```

_Not described yet._

### `activeDescendant`

```typescript
activeDescendant?: string
```

_Not described yet._

### `children`

```typescript
children?: readonly Element[]
```

_Not described yet._
