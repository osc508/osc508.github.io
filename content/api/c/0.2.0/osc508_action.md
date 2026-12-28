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

The key of the element to act on.

### `name`

```c
unsigned name;
```

One of the standard actions.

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

_Not described yet._

### `anchor, caret`

```c
long anchor, caret;
```

For `OSC508_ACTION_SET_SELECTION`.
