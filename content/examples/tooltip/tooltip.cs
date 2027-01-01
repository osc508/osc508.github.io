#:package Osc508@0.5.1

using Osc508;

Button[] buttons =
[
    new("Fetch", "Gets new commits, but leaves your files alone", "Fetched"),
    new("Pull", "Gets new commits and adds them to your branch", "Pulled"),
    new("Push", "Sends your commits to the server", "Pushed"),
];

var focus = 0;
var isOpen = true; // whether the tooltip of the button with the focus is showing
var status = "";

var client = new Client("repository", Console.Out.Write) { OnAction = OnAction };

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
        OnKey(key);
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
    var children = new List<Element>();
    for (var i = 0; i < buttons.Length; i++)
    {
        var (label, tooltip, _) = buttons[i];
        var hasTooltip = isOpen && i == focus;
        children.Add(new Element(Role.Button, label)
        {
            Label = label,
            DescribedBy = hasTooltip ? ["tooltip"] : [],
            Actions = [ActionName.Click],
            Bounds = new Bounds(Left(i), 0, label.Length + 4, 1),
        });
        if (hasTooltip)
            children.Add(new Element(Role.Tooltip, "tooltip")
            {
                Label = tooltip,
                Actions = [ActionName.Dismiss],
                Bounds = new Bounds(Left(i), 1, tooltip.Length + 4, 3),
            });
    }
    children.Add(new Element(Role.Status, "status") { Value = status });
    var root = new Element(Role.Group, "root") { Label = "Repository", Children = children };
    return new Tree(root) { Focus = buttons[focus].Label }; // never the tooltip
}

// The column that a button starts in, and its tooltip too.
int Left(int i) => buttons.Take(i).Sum(button => button.Label.Length + 5);

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = 0; i < buttons.Length; i++)
        Console.Write($"{(i == focus ? "\x1b[7m" : "")}[ {buttons[i].Label} ]\x1b[0m ");
    if (isOpen)
    {
        var tooltip = buttons[focus].Tooltip;
        var line = new string('─', tooltip.Length + 2);
        DrawAt(Left(focus), 1, $"┌{line}┐");
        DrawAt(Left(focus), 2, $"│ {tooltip} │");
        DrawAt(Left(focus), 3, $"└{line}┘");
    }
    DrawAt(0, 5, status);
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

void Move(int step)
{
    focus = (focus + step + buttons.Length) % buttons.Length;
    isOpen = true;
}

void Press(Button button) => status = button.Done; // a real program would run Git here

void OnKey(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab)
        Move(key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1);
    else if (key.Key is ConsoleKey.Escape)
        isOpen = false;
    else if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
        Press(buttons[focus]);
}

void OnAction(ActionRequest action)
{
    if (action.Name == ActionName.Dismiss)
        isOpen = false;
    else
        Press(buttons.First(button => button.Label == action.Key));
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

// A button, with its tooltip and what it says when it's done.
record Button(string Label, string Tooltip, string Done);
