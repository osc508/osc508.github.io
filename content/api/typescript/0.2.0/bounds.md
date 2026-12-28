# `Bounds`

```typescript
interface Bounds {
  readonly col: number
  readonly row: number
  readonly cols: number
  readonly rows: number
}
```

A rectangle of cells, relative to the program's region: the whole screen for a fullscreen program. Terminals use it to
show what a screen reader is reading, so give it to the focused element and to those that take actions.

## Fields

### `col`

```typescript
readonly col: number
```

The column of its left edge, counted from 0.

### `row`

```typescript
readonly row: number
```

The row of its top edge, counted from 0.

### `cols`

```typescript
readonly cols: number
```

How many columns wide it is.

### `rows`

```typescript
readonly rows: number
```

How many rows tall it is.
