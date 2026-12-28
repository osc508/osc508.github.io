# `Client::set_waker`

```rust
pub fn set_waker(&self, wake: impl Fn() + Send + Sync + 'static)
```

Sets a function to call when the terminal gives your program something to do. Either it wants a tree, so draw a frame and publish it, or an action has arrived, so call [`Client::drain_actions`](client-drain_actions.md).

You only need this if your program can go on waiting after it has passed its input to [`Client::feed`](client-feed.md). If it draws a frame after everything it reads, that's enough.

## Parameters

- `wake`: What to call. It runs on the thread that called [`Client::feed`](client-feed.md), so have it wake your event loop instead of drawing right away.

## Example

```rust
client.set_waker(move || {
    let _ = events.send(Event::Redraw);
});
```

## Things to know

- There's only one. Setting another replaces it.

## See also

[`Client::feed`](client-feed.md), [`Client::drain_actions`](client-drain_actions.md), [`Client::wanted`](client-wanted.md)
