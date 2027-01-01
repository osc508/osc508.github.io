#:package Osc508@0.5.1

using Osc508;

string[] rules =
[
    "Welcome to the community garden.",
    "Each plot is 3 metres by 4.",
    "Plots are given out in March.",
    "Water your plot in the morning.",
    "The shed has tools for everybody.",
    "Clean the tools before you put them back.",
    "Compost goes in the green bin.",
    "Dogs have to stay on a lead.",
    "The gate closes at sunset.",
    "Bring your own gloves and seeds.",
    "Harvest day is in early September.",
    "Questions? Ask Kim at plot 7.",
];
const int rows = 5; // how many lines fit on the screen
const int width = 42;
var last = rules.Length - rows; // the furthest that it scrolls

var top = 0; // the first line on the screen
var current = 0; // the line that the user is on
var onScrollbar = false; // whether the focus is there instead of in the text

var client = new Client("garden", Console.Out.Write) { OnAction = Act };

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the scrollbar on Windows
Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
client.Start();
try
{
    while (true)
    {
        Draw();
        if (Read() is not { } key)
            continue; // a message from the terminal
        if (key.KeyChar == '\x3') // Ctrl+C
            break;
        Press(key.Key);
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var lines = rules.Skip(top).Take(rows).Select((line, i) =>
        new Element(Role.Text, $"line {top + i + 1}")
        {
            Label = line,
            Bounds = new Bounds(0, i, width, 1),
        });
    var root = new Element(Role.Region, "root")
    {
        Label = "Garden",
        Children =
        [
            new Element(Role.Group, "rules")
            {
                Label = "Rules",
                Description = $"Lines {top + 1} to {top + rows} of {rules.Length}",
                Actions = [ActionName.ScrollUp, ActionName.ScrollDown],
                Bounds = new Bounds(0, 0, width, rows),
                Children = [.. lines],
            },
            new Element(Role.Scrollbar, "scrollbar")
            {
                Label = "Rules",
                Num = top,
                Min = 0,
                Max = last,
                Step = 1,
                Controls = ["rules"],
                Actions = [ActionName.Increment, ActionName.Decrement],
                Bounds = new Bounds(width + 1, 0, 1, rows),
            },
        ],
    };
    return new Tree(root) { Focus = onScrollbar ? "scrollbar" : $"line {current + 1}" };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    var thumb = top * 3 / last; // it's two rows high
    for (var i = 0; i < rows; i++)
    {
        var style = !onScrollbar && top + i == current ? "\x1b[7m" : "";
        var bar = i == thumb || i == thumb + 1 ? "█" : "│";
        var colour = onScrollbar ? "\x1b[36m" : "";
        Console.Write($"{style}{rules[top + i],-width}\x1b[0m {colour}{bar}\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
void Move(int lines)
{
    current = Math.Clamp(current + lines, 0, rules.Length - 1);
    top = Math.Clamp(top, Math.Max(current - rows + 1, 0), current);
}

// Scrolls this many lines, and keeps the current line on the screen.
void Scroll(int lines)
{
    top = Math.Clamp(top + lines, 0, last);
    current = Math.Clamp(current, top, top + rows - 1);
}

void Press(ConsoleKey key)
{
    if (key is ConsoleKey.Tab) // with or without Shift
        onScrollbar = !onScrollbar;
    var lines = key switch
    {
        ConsoleKey.UpArrow => -1,
        ConsoleKey.DownArrow => 1,
        ConsoleKey.PageUp => -rows,
        ConsoleKey.PageDown => rows,
        ConsoleKey.Home => -rules.Length,
        ConsoleKey.End => rules.Length,
        _ => 0,
    };
    if (onScrollbar)
        Scroll(lines);
    else
        Move(lines);
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.ScrollUp)
        Scroll(-rows);
    else if (action.Name == ActionName.ScrollDown)
        Scroll(rows);
    else
        Scroll(action.Name == ActionName.Increment ? 1 : -1);
}

// Reads a key, or passes a message from the terminal to the client and returns null.
ConsoleKeyInfo? Read()
{
    var key = Console.ReadKey(intercept: true);
    if (key.KeyChar != '\x1b' || !Console.KeyAvailable)
        return key;
    var message = "\x1b" + Console.ReadKey(intercept: true).KeyChar;
    if (message != "\x1b[")
        return null;
    do
        message += Console.ReadKey(intercept: true).KeyChar;
    while (Console.KeyAvailable && message[^1] is >= ' ' and <= '?');
    client.Feed(message);
    return null;
}
