# `TestTerminalOptions`

```typescript
interface TestTerminalOptions {
    send: (data: string) => void
    supported?: boolean
    demand?: boolean
}
```

What [`new TestTerminal`](testterminal-new.md) needs to know. Only `send` is required.

## Fields

### `send`

```typescript
send: (data: string) => void
```

Takes what the terminal sends to the program, such as `(data) => stdin.write(data)`.

### `supported`

```typescript
supported?: boolean
```

`false` for a terminal that doesn't know the protocol.

### `demand`

```typescript
demand?: boolean
```

`false` for a terminal that no screen reader is reading. See [`TestTerminal.demand`](testterminal-demand.md).
