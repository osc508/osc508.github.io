# `Region`

```java
public final class Region {
    public Region(int rows)
    public Region(int rows, @Nullable Integer cursor)
    public int rows()
    public @Nullable Integer cursor()
}
```

The part of the screen an inline program draws in (§7.5).

## Properties

### `rows`

```java
public int rows()
```

How many rows of the screen your program draws in.

### `cursor`

```java
public @Nullable Integer cursor()
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
