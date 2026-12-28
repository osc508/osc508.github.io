# `Client::set_waker`

```rust
pub fn set_waker(&self, wake: impl Fn() + Send + Sync + 'static)
```

Sets a callback for when the program has something to do: the terminal
wants a tree, so draw a frame and publish it, or an action has arrived.
It runs on the thread that calls [`Client::feed`](client-feed.md). A program that does
both after everything it reads doesn't need one.
