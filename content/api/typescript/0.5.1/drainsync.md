# `drainSync`

```typescript
function drainSync(client: Client, timeout = 1000): boolean
```

Waits for the terminal's last messages in a program that exits at once, such as with `process.exit()`. It's in `osc508/exit`.

When a program ends its session, the terminal answers. If nothing reads the answer, it shows up in the shell as if the person had typed it. `await client.close()` waits for that, but nothing asynchronous runs any more in a handler of the `exit` event. This does the waiting there instead.

## Parameters

- `client`: The client, after [`Client.close`](client-close.md) or [`Client.suspend`](client-suspend.md) has been called on it.
- `timeout`: How many milliseconds to wait at most. It's 1000 if you leave it out.

## Returns

`true` if the terminal has sent everything. Otherwise `false`.

## Example

```typescript
process.on("exit", () => {
  void client.close()
  drainSync(client)
})
```

## Things to know

- Call it while the terminal is still in raw mode, and leave raw mode afterwards.
- It reads the terminal itself, and drops anything that people type in the meantime.
- It does nothing on Windows.
- Don't use it with the `fence` option, because only your framework knows when that has been answered.
- If your program can wait, use `await client.close()` instead.

## See also

[`Client.close`](client-close.md), [`Client.drained`](client-drained.md), [`Client.suspend`](client-suspend.md)
