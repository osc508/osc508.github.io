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

The key of the element the user's attention is on. NULL, or one that
isn't in the tree, means the root.

### `presentation`

```c
enum osc508_presentation presentation;
```

_Not described yet._

### `region_rows, region_cursor`

```c
int region_rows, region_cursor;
```

Set these with [`osc508_set_region`](osc508_set_region.md).
