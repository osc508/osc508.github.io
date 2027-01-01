# `Client::start`

```rust
pub fn start(name: &str) -> Self
```

Makes a client and asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through [`Client::feed`](client-feed.md).

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Parameters

- `name`: Your program's name, as people should hear it.

## Returns

A client that's ready to use. If there's no terminal, it does nothing, and [`Client::supported`](client-supported.md) is `Some(false)`.

## Example

```rust
enable_raw_mode();
let client = Client::start("myapp");
```

## Things to know

- It finds the terminal itself, so it works when your program's output goes to a file or a pipe.
- It tells the terminal that your program takes actions that carry text, such as filling in a field. Those arrive as OSC sequences, so make sure that your key handling doesn't take them for typing.
- If your program can't pass on its input, use [`Client::probe`](client-probe.md) instead.

## See also

[`Client::feed`](client-feed.md), [`Client::publish`](client-publish.md)
