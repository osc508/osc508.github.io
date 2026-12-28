# `Client.close`

```typescript
close(): Promise<void>
```

Ends the session. Like [`Client.suspend`](client-suspend.md), it waits up to a second for the terminal's last messages, so keep passing
input to [`Client.feed`](client-feed.md) until it resolves (§6.6).
