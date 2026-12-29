# `Client.suspend`

```typescript
suspend(): Promise<void>
```

Ends the session for a while, so that another program can use the terminal. Call it before you open an editor or a pager, and before your program stops itself, as with Ctrl+Z.

The terminal stops showing your program's tree. Without this, a screen reader could go on describing your program while the editor is open, and the terminal's messages could end up in the editor as if someone had typed them.


## Returns

A promise that resolves once the terminal has sent its last messages, or after a second.

## Example

```typescript
await client.suspend()
spawnSync(editor, [path], { stdio: "inherit" })
client.resume()
```

## Waiting for the terminal

The terminal may have sent messages that your program hasn't read yet. They have to be read before the other program starts, so this waits for them. It's usually instant.

The messages still arrive through [`Client.feed`](client-feed.md), so keep passing input to it until the promise resolves, and only then start the other program.

## Things to know

- Call it while the terminal is still in raw mode. Otherwise the terminal's last messages can show up on the screen.
- Call [`Client.resume`](client-resume.md) when your program has the terminal back. The terminal then asks for a tree if anything still wants one.
- Until then, [`Client.wanted`](client-wanted.md) is false and [`Client.publish`](client-publish.md) does nothing.
- Before your program exits, call [`Client.close`](client-close.md) instead.

## See also

[`Client.resume`](client-resume.md), [`Client.close`](client-close.md), [`Client.feed`](client-feed.md)
