# `osc508_actions`

```c
enum {
	OSC508_CLICK = 1 << 0,
	OSC508_FOCUS = 1 << 1,
	OSC508_EXPAND = 1 << 2,
	OSC508_COLLAPSE = 1 << 3,
	OSC508_INCREMENT = 1 << 4,
	OSC508_DECREMENT = 1 << 5,
	OSC508_SCROLL_INTO_VIEW = 1 << 6,
	OSC508_SCROLL_UP = 1 << 7,
	OSC508_SCROLL_DOWN = 1 << 8,
	OSC508_SHOW_CONTEXT_MENU = 1 << 9,
	OSC508_DISMISS = 1 << 10,
	OSC508_CUSTOM = 1 << 11,
	OSC508_SET_VALUE = 1 << 12,
	OSC508_SET_SELECTION = 1 << 13
};
```

The standard actions (§9.1). Combine the ones an element accepts with |.

## Values

- `OSC508_CLICK = 1 << 0`
- `OSC508_FOCUS = 1 << 1`
- `OSC508_EXPAND = 1 << 2`
- `OSC508_COLLAPSE = 1 << 3`
- `OSC508_INCREMENT = 1 << 4`
- `OSC508_DECREMENT = 1 << 5`
- `OSC508_SCROLL_INTO_VIEW = 1 << 6`
- `OSC508_SCROLL_UP = 1 << 7`
- `OSC508_SCROLL_DOWN = 1 << 8`
- `OSC508_SHOW_CONTEXT_MENU = 1 << 9`
- `OSC508_DISMISS = 1 << 10`
- `OSC508_CUSTOM = 1 << 11`: only in [`osc508_action`](osc508_action.md): elements have custom_actions
- `OSC508_SET_VALUE = 1 << 12`
- `OSC508_SET_SELECTION = 1 << 13`
