# `osc508_custom_action`

```c
struct osc508_custom_action {
	int id;
	const char *label;
};
```

An action of the program's own (§9.2). The id is 1 to 65535.

## Fields

### `id`

```c
int id;
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```c
const char *label;
```

What the action does, in the words that people choose it by, such as "Stage file".
