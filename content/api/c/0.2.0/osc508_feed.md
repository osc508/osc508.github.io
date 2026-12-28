# `osc508_feed`

```c
enum osc508_input osc508_feed(struct osc508_client *, const char *input, size_t length);
```

Takes the program's input, which can be split anywhere, and looks for the
terminal's messages in it.
