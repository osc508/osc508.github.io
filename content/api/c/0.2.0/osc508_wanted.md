# `osc508_wanted`

```c
int osc508_wanted(const struct osc508_client *);
```

Whether anything is reading trees. It's cheap, so check it before building
one.
