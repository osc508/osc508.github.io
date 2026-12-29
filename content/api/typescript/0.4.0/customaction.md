# `CustomAction`

```typescript
interface CustomAction {
  id: number
  label: string
}
```

An action of the program's own (§9.2). `id` is 1 to 65535.

## Fields

### `id`

```typescript
id: number
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```typescript
label: string
```

What the action does, in the words that people choose it by, such as "Stage file".
