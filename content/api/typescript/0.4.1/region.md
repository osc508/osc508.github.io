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

How many rows of the screen your program draws in.

### `cursor`

```typescript
cursor?: number
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
