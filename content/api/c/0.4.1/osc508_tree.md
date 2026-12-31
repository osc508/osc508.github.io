# `osc508_tree`

```c
struct osc508_tree {
	const char *focus;
	enum osc508_presentation presentation;
	int region_rows, region_cursor;
	struct osc508_arena *arena;
};
```

The program's whole interface, as it is on screen now.

## Fields

### `focus`

```c
const char *focus;
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `presentation`

```c
enum osc508_presentation presentation;
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`osc508_presentation`](osc508_presentation.md).

### `region_rows`

```c
int region_rows;
```

How many rows your program draws in, if it doesn't fill the screen. Bounds are counted from the top one. Set it with [`osc508_set_region`](osc508_set_region.md).

### `region_cursor`

```c
int region_cursor;
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Set it with [`osc508_set_region`](osc508_set_region.md).
