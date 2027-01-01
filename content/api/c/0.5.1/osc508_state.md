# `osc508_state`

```c
enum osc508_state {
	OSC508_UNSET,
	OSC508_TRUE,
	OSC508_FALSE,
	OSC508_MIXED
};
```

A true or false that can also be left out, which is what zero does. "Not
selected" and "can't be selected" are different things.

## Values

- `OSC508_UNSET`
- `OSC508_TRUE`: 1, so that a comparison that is true says so
- `OSC508_FALSE`
- `OSC508_MIXED`: For checked only. It is only for a checkbox or menuitemcheckbox that stands for several others, when only some of them are checked (§7.3). Terminals take it for false on a radio, menuitemradio or switch.
