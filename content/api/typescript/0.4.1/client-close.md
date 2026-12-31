# `Client.close`

```typescript
close(): Promise<void>
```

Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.


## Returns

A promise that resolves once the terminal has sent its last messages, or after a second.

## Example

```typescript
await client.close()
process.stdin.setRawMode(false)
```

## Things to know

- The terminal's last messages arrive through [`Client.feed`](client-feed.md), so keep passing input to it until the promise resolves.
- If your program is only making way for another one, call [`Client.suspend`](client-suspend.md) instead.

## See also

[`Client.suspend`](client-suspend.md), [`Client.feed`](client-feed.md), [`Client.start`](client-start.md)
