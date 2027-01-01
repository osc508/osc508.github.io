# `TestAnnouncement`

```typescript
interface TestAnnouncement {
  text: string
  priority: Priority
}
```

Something that your program had read out without showing it on screen, with [`Client.announce`](client-announce.md). [`TestTerminal`](testterminal.md) keeps them in `announcements`.

## Fields

### `text`

```typescript
text: string
```

What's read out.

### `priority`

```typescript
priority: Priority
```

Whether it waits for its turn, or interrupts what the screen reader is saying.
