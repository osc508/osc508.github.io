# `OSC508_BOOL`

```c
#define OSC508_BOOL(condition) ((condition) ? OSC508_TRUE : OSC508_FALSE)
```

`OSC508_TRUE` or `OSC508_FALSE`. Use this for a condition: without it, a false one
is `OSC508_UNSET`.
