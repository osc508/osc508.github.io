Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

@example

## Using a client

:::rust
1. Make it with {new}, once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to {feed}.
3. After each frame, call {publish} if {wanted} is true, and then handle what {drain-actions} returns.
4. Call {suspend} before another program uses the terminal, and {resume} afterwards.
5. Drop it before your program exits. That ends the session, as {suspend} does.
:::
:::dotnet
1. Make it with {new}, set the callbacks below that you need, and call {start} once the terminal is ready.
2. Pass everything your program reads from the terminal to {feed}.
3. After each frame, call {publish} if {wanted} is true.
4. Call {suspend} before another program uses the terminal, and {resume} afterwards.
5. Call {close} before your program exits.
:::
:::java
1. Make it with {new}, set the callbacks below that you need, and call {start} once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to {feed}.
3. After each frame, call {publish} if {wanted} is true.
4. Call {suspend} before another program uses the terminal, and {resume} afterwards.
5. Call {close} before your program exits.
:::
:::go typescript python ruby
1. Make it with {new}, and call {start} once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to {feed}.
3. After each frame, call {publish} if {wanted} is true.
4. Call {suspend} before another program uses the terminal, and {resume} afterwards.
5. Call {close} before your program exits.
:::

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

:::rust
You can share it between threads. While {suspend} waits for the terminal, calls from other threads wait too.
:::
:::go
You can call its methods from any goroutine. {suspend} and {close} are the only ones that wait for the terminal to answer.
:::
:::typescript
Its callbacks run while {feed} is running, so they have finished by the time it returns.
:::
:::python dotnet java ruby
You can call its methods from any thread. Callbacks run on the thread that called {feed}.
:::
:::ruby
Only {wanted} works in a signal handler, because Ruby doesn't allow locks there.
:::
