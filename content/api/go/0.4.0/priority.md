# `Priority`

```go
type Priority uint8
```

Priority says how soon an announcement is spoken.

## Values

- `PriorityPolite`: PriorityPolite waits until the screen reader has finished speaking. The default.
- `PriorityAssertive`: PriorityAssertive interrupts.
