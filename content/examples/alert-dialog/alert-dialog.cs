#:package Osc508@0.5.0

using Osc508;

var commands = 42;
var isOpen = false;
var focus = "open";

var client = new Client("history", Console.Out.Write) { OnAction = Act };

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
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Press(focus);
        else if (isOpen && key.Key is ConsoleKey.Escape)
            Press("cancel");
        else if (isOpen && key.Key is ConsoleKey.Tab) // Shift+Tab too
            focus = focus == "cancel" ? "clear" : "cancel";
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
    var root = new Element(Role.Group, "root") { Label = "History" };
    if (isOpen)
    {
        // Only the dialog, and not what's behind it.
        root.Children =
        [
            new Element(Role.AlertDialog, "dialog")
            {
                Label = "Clear history?",
                DescribedBy = ["message"],
                Actions = [ActionName.Dismiss],
                Bounds = new Bounds(2, 4, 30, 5),
                Children =
                [
                    Text("message", "You can't undo this.", 4, 5),
                    Button("cancel", "Cancel", 4, 7),
                    Button("clear", "Clear", 15, 7),
                ],
            },
        ];
    }
    else
    {
        root.Children =
        [
            Text("count", $"{commands} commands", 0, 0),
            Button("open", "Clear history", 0, 2),
        ];
    }
    return new Tree(root) { Focus = focus };
}

Element Text(string key, string label, int col, int row) => new(Role.Text, key)
{
    Label = label,
    Bounds = new Bounds(col, row, label.Length, 1),
};

Element Button(string key, string label, int col, int row) => new(Role.Button, key)
{
    Label = label,
    Actions = [ActionName.Click],
    Bounds = new Bounds(col, row, label.Length + 4, 1),
};

void Draw()
{
    Console.Write($"\x1b[H\x1b[J{commands} commands");
    DrawButton("open", "Clear history", 0, 2);
    if (isOpen)
    {
        Console.Write("\x1b[5;3H┌─ Clear history? ───────────┐");
        Console.Write("\x1b[6;3H│ You can't undo this.       │");
        Console.Write("\x1b[7;3H│                            │");
        Console.Write("\x1b[8;3H│                            │");
        Console.Write("\x1b[9;3H└────────────────────────────┘");
        DrawButton("cancel", "Cancel", 4, 7);
        DrawButton("clear", "Clear", 15, 7);
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawButton(string key, string label, int col, int row)
{
    var style = key == focus ? "\x1b[7m" : "";
    Console.Write($"\x1b[{row + 1};{col + 1}H{style}[ {label} ]\x1b[0m");
}

void Press(string key)
{
    if (key == "open")
    {
        isOpen = true;
        focus = "cancel";
        return;
    }
    if (key == "clear")
        commands = 0;
    isOpen = false;
    focus = "open"; // back to the button that opened the dialog
}

void Act(ActionRequest action) => Press(action.Name == ActionName.Dismiss ? "cancel" : action.Key);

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
