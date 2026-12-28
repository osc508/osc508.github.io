Sets a function to call when the terminal gives your program something to do. Either it wants a tree, so draw a frame and publish it, or an action has arrived, so call {drain-actions}.

You only need this if your program can go on waiting after it has passed its input to {feed}. If it draws a frame after everything it reads, that's enough.

## Parameters

- `wake`: What to call. It runs on the thread that called {feed}, so have it wake your event loop instead of drawing right away.

## Example

@example

## Things to know

- There's only one. Setting another replaces it.

## See also

{feed}, {drain-actions}, {wanted}
