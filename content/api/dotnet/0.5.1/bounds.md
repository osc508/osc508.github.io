# `Bounds`

```csharp
public readonly record struct Bounds(int Col, int Row, int Cols, int Rows)
```

A rectangle of cells, relative to the program's region: the whole screen for a fullscreen program.
Terminals use it to show what a screen reader is reading, so give it to the focused element and to those that take
actions.

## Properties

### `Col`

```csharp
int Col
```

The column of its left edge, counted from 0.

### `Row`

```csharp
int Row
```

The row of its top edge, counted from 0.

### `Cols`

```csharp
int Cols
```

How many columns wide it is.

### `Rows`

```csharp
int Rows
```

How many rows tall it is.
