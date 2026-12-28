# `State`

```go
type State uint8
```

State is a true or false that can also be left out, which is what the zero
value does. "Not selected" and "can't be selected" are different things.

## Values

- `Unset State = iota`
- `False`
- `True`
- `Mixed`: Mixed is for Checked only.
