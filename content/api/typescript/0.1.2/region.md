# `Region`

```typescript
interface Region {
  rows: number
    cursor?: number
}
```

The part of the screen an inline program draws in (§7.5).

## Fields

### `rows`

```typescript
rows: number
```

_Not described yet._

### `cursor`

```typescript
cursor?: number
```

The region's row the cursor is on after a frame, from 0. The last one if it's left out.
