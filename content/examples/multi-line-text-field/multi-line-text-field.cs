#:package Osc508@0.4.1

using Osc508;

const int Left = 13; // where the field starts
const int Width = 40; // of the field
const int Height = 4;

var focus = "description";
var value = "";
var caret = 0; // in the field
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
        new Element(Role.Textbox, "description")
        {
            Label = "Description",
            Multiline = true,
            Placeholder = "Optional",
            Value = value,
            Selection = focus == "description" ? new Selection(caret, caret) : null,
            Actions = [ActionName.Focus],
            Bounds = new Bounds(Left, 0, Width, Height),
        },
        new Element(Role.Button, "commit")
        {
            Label = "Commit",
            Actions = [ActionName.Click],
            Bounds = new Bounds(Left, 5, 10, 1),
        },
        new Element(Role.Status, "status") { Value = status },
    ],
})
{
    Focus = focus,
};

void Draw()
{
    Console.Write("\x1b[?25l\x1b[H\x1b[J");
    DrawAt(0, 0, "Description:");
    var lines = value.Split('\n');
    for (var i = 0; i < Height; i++)
        DrawAt(Left, i, $"\x1b[4m{lines.ElementAtOrDefault(i),-Width}\x1b[0m");
    if (value == "")
        DrawAt(Left, 0, "\x1b[2;4mOptional\x1b[0m");
    DrawAt(Left, 5, $"{(focus == "commit" ? "\x1b[7m" : "")}[ Commit ]\x1b[0m");
    DrawAt(Left, 7, status);
    if (focus == "description")
    {
        var (line, col) = Position();
        DrawAt(Left + col, line, "\x1b[?25h"); // shows the cursor
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

// The line that the caret is on, and how far along it.
(int Line, int Col) Position()
{
    var before = value[..caret].Split('\n');
    return (before.Length - 1, before[^1].Length);
}

void MoveTo(string key)
{
    focus = key;
    caret = value.Length;
}

void MoveLine(int step)
{
    var lines = value.Split('\n');
    var (line, col) = Position();
    line += step;
    if (line >= 0 && line < lines.Length)
        caret = lines.Take(line).Sum(other => other.Length + 1) + Math.Min(col, lines[line].Length);
}

void Edit(string text, int newCaret)
{
    var lines = text.Split('\n');
    if (lines.Length > Height || lines.Any(line => line.Length >= Width))
        return;
    value = text;
    caret = newCaret;
    status = "";
}

void Commit()
{
    // A real program would run Git.
    status = $"Committed {(value == "" ? "without" : "with")} a description";
    value = "";
    caret = 0;
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab) // with or without Shift
        MoveTo(focus == "commit" ? "description" : "commit");
    else if (focus == "commit")
    {
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Commit();
    }
    else if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, value.Length);
    else if (key.Key is ConsoleKey.UpArrow)
        MoveLine(-1);
    else if (key.Key is ConsoleKey.DownArrow)
        MoveLine(1);
    else if (key.Key is ConsoleKey.Enter)
        Edit(value.Insert(caret, "\n"), caret + 1);
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(value.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~')
        Edit(value.Insert(caret, key.KeyChar.ToString()), caret + 1);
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
