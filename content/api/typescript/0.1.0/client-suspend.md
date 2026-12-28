# `Client.suspend`

```typescript
suspend(): Promise<void>
```

Ends the session before the program hands the terminal to another, such as an editor, or stops itself (§6.4). It
resolves once the terminal has sent its last messages for the session, or after a second, so keep passing input to
[`Client.feed`](client-feed.md) until it does (§6.6).
