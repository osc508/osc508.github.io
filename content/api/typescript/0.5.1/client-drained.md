# `Client.drained`

```typescript
get drained(): boolean
```

Says whether the terminal has answered everything that the client asked it.

`await client.close()` and `await client.suspend()` wait for this by themselves, so most programs don't need it. You need it if your program can't wait there, and reads its input some other way. If it exits at once, use [`drainSync`](drainsync.md).

## Example

```typescript
void client.close()
const deadline = Date.now() + 1000
while (!client.drained && Date.now() < deadline) client.feed(readInput())
```

## Things to know

- A terminal that never answers would leave this false, so stop after a second or so.

## See also

[`Client.suspend`](client-suspend.md), [`Client.close`](client-close.md), [`Client.feed`](client-feed.md)
