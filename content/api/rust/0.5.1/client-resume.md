# `Client::resume`

```rust
pub fn resume(&self)
```

Starts the session again after [`Client::suspend`](client-suspend.md). Call it once your program has the terminal back and has put it in raw mode.

The terminal has forgotten your program's tree by then. If something still wants one, it asks again through [`Client::feed`](client-feed.md), and the next [`Client::publish`](client-publish.md) sends the whole tree.

## Example

```rust
client.suspend();
open_editor();
enable_raw_mode();
client.resume();
draw();
```

## Things to know

- If the client isn't suspended, it does nothing.
- If you made the client with [`Client::probe`](client-probe.md), this waits for the terminal's answer, for up to half a second. Call it before anything else reads the terminal's input.

## See also

[`Client::suspend`](client-suspend.md), [`Client::feed`](client-feed.md), [`Client::publish`](client-publish.md)
