# `osc508_start`

```c
void osc508_start(struct osc508_client *);
```

Asks the terminal whether it supports the protocol. The answer comes in
through [`osc508_feed`](osc508_feed.md), and starts the session.
