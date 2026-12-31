# `Options`

```typescript
interface Options {
    name: string
    write: (data: string) => void
    onDemand?: () => void
    onAction?: (action: Action) => void
    textActions?: boolean
    fence?: (query: string) => Promise<unknown>
}
```

What a client needs to know about your program, how it writes to the terminal, and what to call when the terminal wants something. Only `name` and `write` are needed. Pass it to [`new Client`](client-new.md).

## Fields

### `name`

```typescript
name: string
```

The program's display name.

### `write`

```typescript
write: (data: string) => void
```

Writes to the terminal. Each call is one or more whole sequences, at most 4 KiB unless the terminal takes more, and
has to stay whole among the program's own output. Other output can go between calls.

### `onDemand`

```typescript
onDemand?: () => void
```

Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame and publish its tree. It's
called from [`Client.feed`](client-feed.md).

### `onAction`

```typescript
onAction?: (action: Action) => void
```

Called when a consumer acts on an element, from [`Client.feed`](client-feed.md). Without it, the terminal isn't told that
actions are welcome. Elements can have code of their own for it, which [`Client.handle`](client-handle.md) runs.

### `textActions`

```typescript
textActions?: boolean
```

OSC sequences in the program's input reach [`Client.feed`](client-feed.md), and its own input parser doesn't take them for
typing. If not, text actions aren't asked for (§9.3).

### `fence`

```typescript
fence?: (query: string) => Promise<unknown>
```

For frameworks that ask for device attributes themselves, and would take an answer meant for this: writes `query`,
which may be empty, followed by the framework's own device attributes request, and resolves once the terminal has
answered it. Answers to `query` come first, as terminals answer in order (§6.1, §6.6). With the OpenTUI patch, this
is `renderer.fenceTerminal`.
