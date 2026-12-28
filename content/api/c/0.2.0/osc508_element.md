# `osc508_element`

```c
struct osc508_element {
	enum osc508_role role;
	const char *label;
	const char *value;
	const char *description;
	const char *placeholder;
	const char *lang;
	unsigned actions;
	const struct osc508_custom_action *custom_actions;
	size_t custom_action_count;
	enum osc508_state selected, checked, expanded, pressed;
	unsigned busy : 1;
	unsigned disabled : 1;
	unsigned required : 1;
	unsigned invalid : 1;
	unsigned secret : 1;
	unsigned multiline : 1;
	unsigned multiselectable : 1;
	unsigned readonly : 1;
	long pos, size;
	long level;
	long rows, cols;
	enum osc508_live live;
	const char *labelled_by[4];
	const char *described_by[4];
	const char *controls[4];
	const char *active_descendant;
	unsigned has;
	double num, min, max, step;
	long row, col;
	long anchor, caret;
	int bounds[4];
};
```

One control (§7.3). Make it with [`osc508_add`](osc508_add.md), then fill in what applies. Zero
leaves a field out.

Text is UTF-8. It isn't copied, so it has to last for as long as the tree.
[`osc508_text`](osc508_text.md) copies it into the tree if it wouldn't.

## Fields

### `role`

```c
enum osc508_role role;
```

_Not described yet._

### `label`

```c
const char *label;
```

_Not described yet._

### `value`

```c
const char *value;
```

The element's text. An empty one is sent for a textbox, a searchbox, and
an element with a caret or with `OSC508_ACTION_SET_VALUE` and no number.
A combobox that the user types in needs one of those, or the terminal
takes it for one that only opens a menu.

### `description`

```c
const char *description;
```

_Not described yet._

### `placeholder`

```c
const char *placeholder;
```

_Not described yet._

### `lang`

```c
const char *lang;
```

_Not described yet._

### `actions`

```c
unsigned actions;
```

_Not described yet._

### `custom_actions`

```c
const struct osc508_custom_action *custom_actions;
```

_Not described yet._

### `custom_action_count`

```c
size_t custom_action_count;
```

_Not described yet._

### `selected, checked, expanded, pressed`

```c
enum osc508_state selected, checked, expanded, pressed;
```

_Not described yet._

### `busy`

```c
unsigned busy : 1;
```

True or false.

### `disabled`

```c
unsigned disabled : 1;
```

_Not described yet._

### `required`

```c
unsigned required : 1;
```

_Not described yet._

### `invalid`

```c
unsigned invalid : 1;
```

_Not described yet._

### `secret`

```c
unsigned secret : 1;
```

"protected" in the protocol, which is a keyword in C++. Its value is never sent.

### `multiline`

```c
unsigned multiline : 1;
```

_Not described yet._

### `multiselectable`

```c
unsigned multiselectable : 1;
```

_Not described yet._

### `readonly`

```c
unsigned readonly : 1;
```

_Not described yet._

### `pos, size`

```c
long pos, size;
```

pos counts from 1. size can be more than the elements present, for long
lists that only include what's on screen.

### `level`

```c
long level;
```

_Not described yet._

### `rows, cols`

```c
long rows, cols;
```

_Not described yet._

### `live`

```c
enum osc508_live live;
```

_Not described yet._

### `labelled_by`

```c
const char *labelled_by[4];
```

Keys of other elements in the tree.

### `described_by`

```c
const char *described_by[4];
```

_Not described yet._

### `controls`

```c
const char *controls[4];
```

_Not described yet._

### `active_descendant`

```c
const char *active_descendant;
```

_Not described yet._

### `has`

```c
unsigned has;
```

Set these with the functions below, because they can be zero.

### `num, min, max, step`

```c
double num, min, max, step;
```

_Not described yet._

### `row, col`

```c
long row, col;
```

_Not described yet._

### `anchor, caret`

```c
long anchor, caret;
```

_Not described yet._

### `bounds`

```c
int bounds[4];
```

_Not described yet._
