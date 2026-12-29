# `Client`

```rust
pub struct Client;
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```rust
let client = Client::start("myapp");

while let Some(input) = read_input() {
    if !client.feed(&input) {
        handle_keys(&input);
    }
    for action in client.drain_actions() {
        act(action);
    }

    draw();
    if client.wanted() {
        if let Err(error) = client.publish(&tree()) {
            log(error);
        }
    }
}
```

## Using a client

1. Make it with [`Client::start`](client-start.md), once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client::feed`](client-feed.md).
3. After each frame, call [`Client::publish`](client-publish.md) if [`Client::wanted`](client-wanted.md) is true, and then handle what [`Client::drain_actions`](client-drain_actions.md) returns.
4. Call [`Client::suspend`](client-suspend.md) before another program uses the terminal, and [`Client::resume`](client-resume.md) afterwards.
5. Drop it before your program exits. That ends the session, as [`Client::suspend`](client-suspend.md) does.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can share it between threads. While [`Client::suspend`](client-suspend.md) waits for the terminal, calls from other threads wait too.
