# `osc508_tree`

```c
struct osc508_tree {
	const char *focus;
	int supplement;
	int region_rows;
	int region_cursor;
	struct osc508_arena *arena;
};
```

The program's whole interface, as it is on screen now.

## Fields

### `focus`

```c
const char *focus;
```

The key of the element the user's attention is on. NULL, or one that
isn't in the tree, means the root.

### `supplement`

```c
int supplement;
```

Set to add the tree to the terminal's text, not replace it (§11.3).

### `region_rows`

```c
int region_rows;
```

For inline programs, the rows it draws in, and which of them the cursor
is on once a frame is drawn: 1 for the first, 0 for the last (§7.5).

### `region_cursor`

```c
int region_cursor;
```

_Not described yet._
