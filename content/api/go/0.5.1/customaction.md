# `CustomAction`

```go
type CustomAction struct {
	ID    int    `json:"id"`
	Label string `json:"label"`
}
```

CustomAction is an action of the program's own (§9.2). ID is 1 to 65535.

## Fields

### `ID`

```go
ID int
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `Label`

```go
Label string
```

What the action does, in the words that people choose it by, such as "Stage file".
