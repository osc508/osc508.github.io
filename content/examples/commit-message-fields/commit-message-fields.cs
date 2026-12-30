#:package Osc508@0.4.0

using Osc508;

(string Key, string Label, int Row, int Rows)[] fields =
[
    ("summary", "Summary", 0, 1),
    ("description", "Description", 2, 4),
];
string[] tabOrder = ["summary", "description", "commit"];
const int Left = 13; // where the fields start
const int Width = 40; // of a field

var focus = "summary";
var values = fields.ToDictionary(field => field.Key, _ => "");
var caret = 0; // in the field that has the focus
var status = "";

var client = new Client("commit", Console.Out.Write) { OnAction = Act };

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
Tree Describe() => new(new Element(Role.Group, "root")
{
    Label = "New commit",
    Children =
    [
        .. fields.Select(field => Field(field.Key, field.Label, field.Row, field.Rows)),
        new Element(Role.Button, "commit")
        {
            Label = "Commit",
            Actions = [ActionName.Click],
            Bounds = new Bounds(Left, 7, 10, 1),
        },
        new Element(Role.Status, "status") { Value = status },
    ],
})
{
    Focus = focus,
};

Element Field(string key, string label, int row, int rows) => new(Role.Textbox, key)
{
    Label = label,
    Multiline = key == "description",
    Placeholder = key == "description" ? "Optional" : null,
    Value = values[key],
    Selection = key == focus ? new Selection(caret, caret) : null,
    Actions = [ActionName.Focus],
    Bounds = new Bounds(Left, row, Width, rows),
};

void Draw()
{
    Console.Write("\x1b[?25l\x1b[H\x1b[J");
    foreach (var (key, label, row, rows) in fields)
    {
        DrawAt(0, row, $"{label}:");
        var lines = values[key].Split('\n');
        for (var i = 0; i < rows; i++)
            DrawAt(Left, row + i, $"\x1b[4m{lines.ElementAtOrDefault(i),-Width}\x1b[0m");
    }
    if (values["description"] == "")
        DrawAt(Left, fields[1].Row, "\x1b[2;4mOptional\x1b[0m");
    DrawAt(Left, 7, $"{(focus == "commit" ? "\x1b[7m" : "")}[ Commit ]\x1b[0m");
    DrawAt(Left, 9, status);
    if (values.ContainsKey(focus))
    {
        var (line, col) = Position();
        DrawAt(Left + col, fields[Array.IndexOf(tabOrder, focus)].Row + line, "\x1b[?25h"); // shows the cursor
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

// The line that the caret is on, and how far along it.
(int Line, int Col) Position()
{
    var before = values[focus][..caret].Split('\n');
    return (before.Length - 1, before[^1].Length);
}

void MoveTo(string key)
{
    focus = key;
    caret = values.GetValueOrDefault(key, "").Length;
}

void MoveLine(int step)
{
    var lines = values[focus].Split('\n');
    var (line, col) = Position();
    line += step;
    if (line >= 0 && line < lines.Length)
        caret = lines.Take(line).Sum(other => other.Length + 1) + Math.Min(col, lines[line].Length);
}

void Edit(string text, int newCaret)
{
    var lines = text.Split('\n');
    if (lines.Length > fields[Array.IndexOf(tabOrder, focus)].Rows || lines.Any(line => line.Length >= Width))
        return;
    values[focus] = text;
    caret = newCaret;
    status = "";
}

void Commit()
{
    if (values["summary"] == "")
    {
        status = "Enter a summary first";
        return;
    }
    // A real program would run Git.
    status = $"Committed: {values["summary"]}";
    values = fields.ToDictionary(field => field.Key, _ => "");
    caret = 0;
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab)
    {
        var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
        MoveTo(tabOrder[(Array.IndexOf(tabOrder, focus) + step + tabOrder.Length) % tabOrder.Length]);
    }
    else if (!values.TryGetValue(focus, out var text))
    {
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Commit();
    }
    else if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, text.Length);
    else if (key.Key is ConsoleKey.UpArrow)
        MoveLine(-1);
    else if (key.Key is ConsoleKey.DownArrow)
        MoveLine(1);
    else if (key.Key is ConsoleKey.Enter && focus == "summary")
        Commit();
    else if (key.Key is ConsoleKey.Enter)
        Edit(text.Insert(caret, "\n"), caret + 1);
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(text.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~')
        Edit(text.Insert(caret, key.KeyChar.ToString()), caret + 1);
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.Focus)
        MoveTo(action.Key);
    else
        Commit();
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
