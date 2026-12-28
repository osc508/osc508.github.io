# `Priority`

```go
type Priority string
```

Priority says how soon an announcement is spoken.

## Values

- `PriorityPolite Priority = "polite"`: PriorityPolite waits until the screen reader has finished speaking. The default.
- `PriorityAssertive Priority = "assertive"`: PriorityAssertive interrupts.
