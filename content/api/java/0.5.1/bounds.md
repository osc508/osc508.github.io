# `Bounds`

```java
public final class Bounds {
    public Bounds(int col, int row, int cols, int rows)
    public int col()
    public int row()
    public int cols()
    public int rows()
}
```

A rectangle of cells, relative to the program's region: the whole screen for a fullscreen
program. Terminals use it to show what a screen reader is reading, so give it to the focused
element and to those that take actions.

## Properties

### `col`

```java
public int col()
```

The column of its left edge, counted from 0.

### `row`

```java
public int row()
```

The row of its top edge, counted from 0.

### `cols`

```java
public int cols()
```

How many columns wide it is.

### `rows`

```java
public int rows()
```

How many rows tall it is.
