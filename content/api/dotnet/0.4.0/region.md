# `Region`

```csharp
public readonly record struct Region(int Rows, int? Cursor = null)
```

The part of the screen an inline program draws in (§7.5).

## Properties

### `Rows`

```csharp
int Rows
```

How many rows of the screen your program draws in.

### `Cursor`

```csharp
int? Cursor
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
