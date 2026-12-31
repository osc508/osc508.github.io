#:package Osc508@0.4.1

using Osc508;

(string Key, string Label)[] fields =
[
    ("host", "Host"),
    ("port", "Port"),
    ("user", "User"),
    ("database", "Database"),
    ("certificate", "Certificate"),
];
(string Key, string Label, int Col)[] buttons =
[
    ("test", "Test Connection", 18),
    ("add", "Add", 38),
    ("cancel", "Cancel", 46),
];
string[] tabOrder = [.. fields.Select(field => field.Key), .. buttons.Select(button => button.Key)];
string[] hint = ["For example, /etc/db.pem. Leave it empty", "to connect without encryption"];
const int Width = 30; // of a field

var connection = "No connections";
var isOpen = false;
var focus = "open";
var values = fields.ToDictionary(field => field.Key, _ => "");
var caret = 0; // in the field that has the focus
var status = "";

var client = new Client("database", Console.Out.Write) { OnAction = Act };

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h"); // the alternate screen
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
        Press(key);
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
    var root = new Element(Role.Group, "root") { Label = "Database client" };
    if (isOpen)
    {
        // Only the dialog, and not what's behind it.
        root.Children =
        [
            new Element(Role.Dialog, "dialog")
            {
                Label = "Add Connection",
                Actions = [ActionName.Dismiss],
                Bounds = new Bounds(2, 4, 56, 11),
                Children =
                [
                    .. fields.Select((field, i) => Field(field.Key, field.Label, 5 + i)),
                    new Element(Role.Text, "hint")
                    {
                        Label = string.Join(" ", hint),
                        Bounds = new Bounds(13, 10, 43, 2),
                    },
                    new Element(Role.Status, "status") { Value = status },
                    .. buttons.Select(button => Button(button.Key, button.Label, button.Col, 13)),
                ],
            },
        ];
    }
    else
    {
        root.Children =
        [
            new Element(Role.Text, "connection")
            {
                Label = connection,
                Bounds = new Bounds(0, 0, connection.Length, 1),
            },
            Button("open", "Add Connection", 0, 2),
        ];
    }
    return new Tree(root) { Focus = focus };
}

Element Field(string key, string label, int row) => new(Role.Textbox, key)
{
    Label = label,
    DescribedBy = key == "certificate" ? ["hint"] : [],
    Value = values[key],
    Selection = key == focus ? new Selection(caret, caret) : null,
    Actions = [ActionName.Focus],
    Bounds = new Bounds(26, row, Width, 1),
};

Element Button(string key, string label, int col, int row) => new(Role.Button, key)
{
    Label = label,
    Actions = [ActionName.Click],
    Bounds = new Bounds(col, row, label.Length + 4, 1),
};

void Draw()
{
    Console.Write($"\x1b[?25l\x1b[H\x1b[J{connection}");
    DrawButton("open", "Add Connection", 0, 2);
    if (isOpen)
    {
        DrawAt(2, 4, $"┌─ Add Connection {new string('─', 37)}┐");
        for (var row = 5; row < 14; row++)
            DrawAt(2, row, $"│{new string(' ', 54)}│");
        DrawAt(2, 14, $"└{new string('─', 54)}┘");
        for (var i = 0; i < fields.Length; i++)
        {
            DrawAt(4, 5 + i, $"{fields[i].Label + ":",21}");
            DrawAt(26, 5 + i, $"\x1b[4m{values[fields[i].Key],-Width}\x1b[0m");
        }
        DrawAt(13, 10, hint[0]);
        DrawAt(13, 11, hint[1]);
        DrawAt(26, 12, status);
        foreach (var (key, label, col) in buttons)
            DrawButton(key, label, col, 13);
        if (values.ContainsKey(focus))
            DrawAt(26 + caret, 5 + Array.IndexOf(tabOrder, focus), "\x1b[?25h"); // shows the cursor
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawButton(string key, string label, int col, int row) =>
    DrawAt(col, row, $"{(key == focus ? "\x1b[7m" : "")}[ {label} ]\x1b[0m");

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

void MoveTo(string key)
{
    focus = key;
    caret = values.GetValueOrDefault(key, "").Length;
}

void Click(string key)
{
    switch (key)
    {
        case "test":
            // A real program would connect to the server.
            var isComplete = fields.All(field => field.Key == "certificate" || values[field.Key] != "");
            status = isComplete ? "Connection works" : "Connection incomplete";
            break;
        case "open":
            isOpen = true;
            values = fields.ToDictionary(field => field.Key, _ => "");
            status = "";
            MoveTo("host");
            break;
        case "add" or "cancel":
            if (key == "add")
                connection = $"Connection: {values["host"]}:{values["port"]}";
            isOpen = false;
            MoveTo("open"); // back to the button that opened the dialog
            break;
    }
}

void Edit(string text, int newCaret)
{
    values[focus] = text;
    caret = newCaret;
    status = "";
}

void Press(ConsoleKeyInfo key)
{
    if (isOpen && key.Key is ConsoleKey.Escape)
        Click("cancel");
    else if (isOpen && key.Key is ConsoleKey.Tab)
    {
        var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
        MoveTo(tabOrder[(Array.IndexOf(tabOrder, focus) + step + tabOrder.Length) % tabOrder.Length]);
    }
    else if (!values.TryGetValue(focus, out var text))
    {
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Click(focus);
    }
    else if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, text.Length);
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(text.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~' && text.Length < Width - 1)
        Edit(text.Insert(caret, key.KeyChar.ToString()), caret + 1);
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.Dismiss)
        Click("cancel");
    else if (action.Name == ActionName.Focus)
        MoveTo(action.Key);
    else
        Click(action.Key);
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
