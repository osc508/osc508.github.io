# `CustomAction`

```python
class CustomAction(NamedTuple):
    id: int
    label: str
```

An action of the program's own (§9.2).

## Fields

### `id`

```python
id: int
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```python
label: str
```

What the action does, in the words that people choose it by, such as "Stage file".
