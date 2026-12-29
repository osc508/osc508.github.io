#:package Osc508@0.4.0

using Osc508;

const string File = """
    theme = dark
    editor = vim
    diff = vim
    pager = less
    """;
const int FileWidth = 56, FileRows = 5;
(string Key, string Label)[] fields = [("find", "Find"), ("replacement", "Replace with")];
const int FieldWidth = 30;
(string Key, string Label, int Col)[] buttons =
[
    ("next", "Find Next", 13),
    ("replace", "Replace", 27),
    ("close", "Close", 39),
];
string[] tabOrder = ["find", "replacement", "next", "replace", "close", "file"]; // while the dialog is open

var isOpen = false;
var focus = "file";
var values = new Dictionary<string, string> { ["file"] = File, ["find"] = "", ["replacement"] = "" };
var selections = values.Keys.ToDictionary(key => key, _ => new Selection(0, 0));
var status = "";

var client = new Client("editor", Console.Out.Write) { OnAction = Act };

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
    // The file is always here, also while the dialog is open.
    var children = new List<Element>
    {
        new(Role.Textbox, "file")
        {
            Label = "config.ini",
            Multiline = true,
            Value = values["file"],
            Selection = selections["file"],
            Actions = [ActionName.Focus],
            Bounds = new Bounds(0, 0, FileWidth, FileRows),
        },
    };
    if (isOpen)
        children.Add(new Element(Role.Dialog, "dialog")
        {
            Label = "Find and Replace",
            Actions = [ActionName.Dismiss],
            Bounds = new Bounds(0, 6, 56, 6),
            Children =
            [
                .. fields.Select((field, i) => Field(field.Key, field.Label, 7 + i)),
                new Element(Role.Status, "status") { Value = status },
                .. buttons.Select(button => Button(button.Key, button.Label, button.Col)),
            ],
        });
    var root = new Element(Role.Group, "root") { Label = "Editor", Children = children };
    return new Tree(root) { Focus = focus };
}

Element Field(string key, string label, int row) => new(Role.Textbox, key)
{
    Label = label,
    Value = values[key],
    Selection = key == focus ? selections[key] : null,
    Actions = [ActionName.Focus],
    Bounds = new Bounds(16, row, FieldWidth, 1),
};

Element Button(string key, string label, int col) => new(Role.Button, key)
{
    Label = label,
    Actions = [ActionName.Click],
    Bounds = new Bounds(col, 10, label.Length + 4, 1),
};

void Draw()
{
    var file = values["file"];
    var (start, end) = Selected("file");
    file = $"{file[..start]}\x1b[7m{file[start..end]}\x1b[0m{file[end..]}";
    Console.Write("\x1b[?25l\x1b[H\x1b[J" + file.Replace("\n", "\r\n"));
    if (isOpen)
    {
        DrawAt(0, 6, $"┌─ Find and Replace {new string('─', 35)}┐");
        for (var row = 7; row < 11; row++)
            DrawAt(0, row, $"│{new string(' ', 54)}│");
        DrawAt(0, 11, $"└{new string('─', 54)}┘");
        for (var i = 0; i < fields.Length; i++)
        {
            DrawAt(2, 7 + i, $"{fields[i].Label + ":",13}");
            DrawAt(16, 7 + i, $"\x1b[4m{values[fields[i].Key],-FieldWidth}\x1b[0m");
        }
        DrawAt(2, 9, status);
        foreach (var (key, label, col) in buttons)
            DrawAt(col, 10, $"{(key == focus ? "\x1b[7m" : "")}[ {label} ]\x1b[0m");
    }
    else
    {
        DrawAt(0, 6, "Ctrl+F: Find and Replace");
    }
    if (selections.TryGetValue(focus, out var selection))
    {
        var (row, col) = focus == "file"
            ? Position(selection.Focus)
            : (7 + Array.IndexOf(tabOrder, focus), 16 + selection.Focus);
        DrawAt(col, row, "\x1b[?25h"); // shows the cursor
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

// The row and column of a place in the file.
(int Row, int Col) Position(int offset)
{
    var before = values["file"][..offset].Split('\n');
    return (before.Length - 1, before[^1].Length);
}

// Where the selection starts and ends. The text is all ASCII, so its indexes are the same as code points.
(int Start, int End) Selected(string key)
{
    var (anchor, caret) = selections[key];
    return (Math.Min(anchor, caret), Math.Max(anchor, caret));
}

void Click(string key)
{
    if (key == "next")
    {
        status = FindNext();
    }
    else if (key == "replace")
    {
        var (start, end) = Selected("file");
        if (end > start && values["file"][start..end] == values["find"])
        {
            ReplaceSelection("file", values["replacement"]);
            status = "Replaced. " + FindNext();
        }
        else
        {
            status = FindNext();
        }
    }
    else if (key == "close")
    {
        isOpen = false;
        focus = "file";
    }
}

// Selects the next match in the file, and returns what to say about it.
string FindNext()
{
    var (file, text) = (values["file"], values["find"]);
    var start = file.IndexOf(text, Selected("file").End, StringComparison.Ordinal);
    if (start < 0)
        start = file.IndexOf(text, StringComparison.Ordinal); // from the top again
    if (text == "" || start < 0)
        return "No matches";
    selections["file"] = new Selection(start, start + text.Length);
    var (row, _) = Position(start);
    return $"Line {row + 1}: {file.Split('\n')[row]}";
}

void ReplaceSelection(string key, string text)
{
    var (start, end) = Selected(key);
    values[key] = values[key][..start] + text + values[key][end..];
    MoveCaret(key, start + text.Length);
}

void MoveCaret(string key, int to) => selections[key] = new Selection(to, to);

void Press(ConsoleKeyInfo key)
{
    if (key is { Key: ConsoleKey.F, Modifiers: ConsoleModifiers.Control })
    {
        isOpen = true;
        status = "";
        focus = "find";
    }
    else if (isOpen && key.Key is ConsoleKey.Tab)
    {
        var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
        focus = tabOrder[(Array.IndexOf(tabOrder, focus) + step + tabOrder.Length) % tabOrder.Length];
    }
    else if (focus == "file")
        Edit(key);
    else if (key.Key is ConsoleKey.Escape)
        Click("close");
    else if (values.ContainsKey(focus))
    {
        if (key.Key is ConsoleKey.Enter)
            Click("next");
        else
            Edit(key);
    }
    else if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
        Click(focus);
}

// Handles a key in the file or in a field.
void Edit(ConsoleKeyInfo key)
{
    var text = values[focus];
    var caret = selections[focus].Focus;
    if (key.Key is ConsoleKey.LeftArrow)
        MoveCaret(focus, Math.Max(caret - 1, 0));
    else if (key.Key is ConsoleKey.RightArrow)
        MoveCaret(focus, Math.Min(caret + 1, text.Length));
    else if (key.Key is ConsoleKey.UpArrow or ConsoleKey.DownArrow && focus == "file")
    {
        var lines = text.Split('\n');
        var (row, col) = Position(caret);
        row += key.Key is ConsoleKey.DownArrow ? 1 : -1;
        if (row >= 0 && row < lines.Length)
            MoveCaret(focus, lines.Take(row).Sum(line => line.Length + 1) + Math.Min(col, lines[row].Length));
    }
    else if (key.Key is ConsoleKey.Backspace)
    {
        var (start, end) = Selected(focus);
        if (start == end)
            selections[focus] = new Selection(Math.Max(start - 1, 0), end);
        ReplaceSelection(focus, "");
    }
    else if (key.Key is ConsoleKey.Enter)
    {
        if (text.Split('\n').Length < FileRows)
            ReplaceSelection(focus, "\n");
    }
    else if (key.KeyChar is >= ' ' and <= '~')
    {
        var width = focus == "file" ? FileWidth : FieldWidth;
        var line = text.Split('\n')[text[..caret].Count(character => character == '\n')];
        if (line.Length < width - 1)
            ReplaceSelection(focus, key.KeyChar.ToString());
    }
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.Dismiss)
        Click("close");
    else if (action.Name == ActionName.Focus)
        focus = action.Key;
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
