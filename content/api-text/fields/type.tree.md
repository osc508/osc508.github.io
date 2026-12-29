## root

The element that everything else is inside.

## focus

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

## presentation

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See {type.presentation}.

## region, region-rows

:::rust go typescript python dotnet java ruby
The part of the screen that your program draws in, if it doesn't fill the screen. {type.bounds} are counted from its top row. See {type.region}.
:::
:::c
How many rows your program draws in, if it doesn't fill the screen. Bounds are counted from the top one. Set it with {set-region}.
:::

## region-cursor

Which of those rows the cursor is on once a frame is drawn, counted from 0. Set it with {set-region}.
