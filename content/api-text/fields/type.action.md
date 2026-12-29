## key

The key of the element to act on. It's always one that was in the last tree you published.

## name, kind

:::rust
What to do to it, with what it takes to do it, such as the new text. It's always something that the element listed. See {type.actionkind}.
:::
:::go typescript python dotnet java ruby c
What to do to it. It's always something that the element listed. See {type.actionname}.
:::

## num

:::rust go python dotnet java ruby
The number to change the element to, when someone sets the value of something with a number, such as a slider.
:::
:::c
The number to change the element to, when someone sets the value of something with a number, such as a slider. It counts only for `OSC508_ACTION_SET_VALUE`, and only when `{.value}` is `NULL`.
:::

## anchor

Where the new selection starts, for `OSC508_ACTION_SET_SELECTION`. It's counted in Unicode code points from 0.

## caret

Where the caret goes, for `OSC508_ACTION_SET_SELECTION`. It's the same as `{.anchor}` if nothing should be selected.
