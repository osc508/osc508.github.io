#:package Osc508@0.4.0

using Osc508;

string[] files = ["app.ts", "login.ts", "menu.ts"];

// Each item in the menu, with a key that chooses it and what the status says then.
(string Label, string Key, string Done)[] items =
[
    ("Open", "o", "Opened"),
    ("Stage", "s", "Staged"),
    ("Discard", "d", "Discarded"),
];

const string Hint = "Press m for a menu";

var file = 0; // the current one
int? item = null; // the current one in the menu, or null when it's closed
var status = "";

var client = new Client("changes", Console.Out.Write) { OnAction = OnAction };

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
    var options = files.Select((name, i) => new Element(Role.Option, name)
    {
        Label = name,
        Selected = i == file,
        Pos = i + 1,
        Size = files.Length,
        Actions = [ActionName.Focus, ActionName.ShowContextMenu],
        Bounds = new Bounds(0, i + 1, 24, 1),
    });
    List<Element> children =
    [
        new Element(Role.Listbox, "files")
        {
            Label = "Files",
            Description = Hint,
            Children = [.. options],
        },
    ];
    if (item != null)
        children.Add(DescribeMenu());
    children.Add(new Element(Role.Status, "status") { Value = status });
    var root = new Element(Role.Group, "root") { Label = "Changes", Children = children };
    return new Tree(root) { Focus = item is { } i ? items[i].Label : files[file] };
}

Element DescribeMenu()
{
    var described = items.Select((other, i) => new Element(Role.MenuItem, other.Label)
    {
        Label = other.Label,
        Description = other.Key,
        Pos = i + 1,
        Size = items.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(7, file + i + 3, 13, 1),
    });
    return new Element(Role.Menu, "menu")
    {
        Label = "Actions",
        Actions = [ActionName.Dismiss],
        Bounds = new Bounds(6, file + 2, 15, items.Length + 2),
        Children = [.. described],
    };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J┌─ Files ──────────────┐\r\n");
    for (var i = 0; i < files.Length; i++)
        Console.Write($"│ {(i == file ? ">" : " ")} {files[i],-18} │\r\n");
    Console.Write("└──────────────────────┘\r\n");
    Console.Write($"{Hint}\r\n{status}");
    if (item != null)
    {
        DrawAt(6, file + 2, "┌─────────────┐");
        for (var i = 0; i < items.Length; i++)
        {
            var style = i == item ? "\x1b[7m" : "";
            var text = $" {items[i].Label,-10}{items[i].Key} ";
            DrawAt(6, file + i + 3, $"│{style}{text}\x1b[0m│");
        }
        DrawAt(6, file + items.Length + 3, "└─────────────┘");
    }
    // Leaves the terminal's own cursor on the current item, although it's hidden.
    if (item is { } current)
        DrawAt(8, file + current + 3, "");
    else
        DrawAt(4, file + 1, "");
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

void Move(int step)
{
    if (item is { } i)
        item = (i + step + items.Length) % items.Length;
    else
        file = Math.Clamp(file + step, 0, files.Length - 1);
}

void OpenMenu()
{
    item = 0;
    status = "";
}

void Choose(int index)
{
    status = $"{items[index].Done} {files[file]}";
    item = null; // closes the menu, which moves the focus back to the file
}

void OnKey(ConsoleKeyInfo key)
{
    var letter = key.KeyChar.ToString();
    var index = Array.FindIndex(items, other => other.Key == letter);
    if (key.Key == ConsoleKey.UpArrow)
        Move(-1);
    else if (key.Key == ConsoleKey.DownArrow)
        Move(1);
    else if (item == null && letter == "m")
        OpenMenu();
    else if (item is not { } current)
        return;
    else if (key.Key == ConsoleKey.Escape)
        item = null;
    else if (key.Key == ConsoleKey.Enter)
        Choose(current);
    else if (index >= 0)
        Choose(index);
}

void OnAction(ActionRequest action)
{
    if (action.Name == ActionName.Dismiss)
    {
        item = null;
    }
    else if (action.Name == ActionName.Click)
    {
        Choose(Array.FindIndex(items, other => other.Label == action.Key));
    }
    else
    {
        file = Array.IndexOf(files, action.Key);
        if (action.Name == ActionName.ShowContextMenu)
            OpenMenu();
        else
            item = null;
    }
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
