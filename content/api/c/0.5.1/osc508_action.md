# `osc508_action`

```c
struct osc508_action {
	const char *key;
	unsigned name;
	int custom_id;
	const char *value;
	double num;
	long anchor, caret;
};
```

Something a screen reader or another consumer asked the program to do.

## Fields

### `key`

```c
const char *key;
```

The key of the element to act on. It's always one that was in the last tree you published.

### `name`

```c
unsigned name;
```

What to do to it. It's always something that the element listed. See [`osc508_actions`](osc508_actions.md).

### `custom_id`

```c
int custom_id;
```

For `OSC508_ACTION_CUSTOM`.

### `value`

```c
const char *value;
```

For `OSC508_ACTION_SET_VALUE`: text or, if value is NULL, a number. Text
has no control characters, except for line breaks and tabs if the element
is multiline.

### `num`

```c
double num;
```

The number to change the element to, when someone sets the value of something with a number, such as a slider. It counts only for `OSC508_ACTION_SET_VALUE`, and only when `value` is `NULL`.

### `anchor`

```c
long anchor;
```

Where the new selection starts, for `OSC508_ACTION_SET_SELECTION`. It's counted in Unicode code points from 0.

### `caret`

```c
long caret;
```

Where the caret goes, for `OSC508_ACTION_SET_SELECTION`. It's the same as `anchor` if nothing should be selected.
