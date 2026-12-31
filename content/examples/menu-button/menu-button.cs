#:package Osc508@0.5.0

using Osc508;

string[] items = ["File", "Folder", "Link"];

int? item = null; // the current one in the menu, or null when it's closed
var status = "";

var client = new Client("files", Console.Out.Write) { OnAction = OnAction };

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
    List<Element> children =
    [
        new Element(Role.Button, "new")
        {
            Label = "New",
            Expanded = item != null,
            Controls = item != null ? ["menu"] : [],
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, 0, 9, 1),
        },
    ];
    if (item != null)
        children.Add(DescribeMenu());
    children.Add(new Element(Role.Status, "status") { Value = status });
    var root = new Element(Role.Group, "root") { Label = "File manager", Children = children };
    return new Tree(root) { Focus = item is { } i ? items[i] : "new" };
}

Element DescribeMenu()
{
    var described = items.Select((label, i) => new Element(Role.MenuItem, label)
    {
        Label = label,
        Pos = i + 1,
        Size = items.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(1, i + 2, 10, 1),
    });
    return new Element(Role.Menu, "menu")
    {
        Label = "New",
        Actions = [ActionName.Dismiss],
        Bounds = new Bounds(0, 1, 12, items.Length + 2),
        Children = [.. described],
    };
}

void Draw()
{
    Console.Write($"\x1b[H\x1b[J{Highlight("[ New v ]", item == null)}");
    DrawAt(0, 7, status);
    if (item != null)
    {
        DrawAt(0, 1, "┌──────────┐");
        for (var i = 0; i < items.Length; i++)
            DrawAt(0, i + 2, $"│{Highlight($" {items[i],-9}", i == item)}│");
        DrawAt(0, items.Length + 2, "└──────────┘");
    }
    // Leaves the terminal's own cursor on the current item, although it's hidden.
    DrawAt(2, item + 2 ?? 0, "");
    if (client.Wanted)
        client.Publish(Describe());
}

string Highlight(string text, bool isCurrent) => isCurrent ? $"\x1b[7m{text}\x1b[0m" : text;

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

void OpenMenu(int index)
{
    item = index;
    status = "";
}

void Choose(int index)
{
    status = $"{items[index]} created";
    item = null; // closes the menu, which moves the focus back to the button
}

void OnKey(ConsoleKeyInfo key)
{
    switch (key.Key, item)
    {
        case (ConsoleKey.Enter or ConsoleKey.Spacebar or ConsoleKey.DownArrow, null):
            OpenMenu(0);
            break;
        case (ConsoleKey.UpArrow, null):
            OpenMenu(items.Length - 1);
            break;
        case (ConsoleKey.UpArrow, { } i):
            item = (i + items.Length - 1) % items.Length;
            break;
        case (ConsoleKey.DownArrow, { } i):
            item = (i + 1) % items.Length;
            break;
        case (ConsoleKey.Enter or ConsoleKey.Spacebar, { } i):
            Choose(i);
            break;
        case (ConsoleKey.Escape, _):
            item = null;
            break;
    }
}

void OnAction(ActionRequest action)
{
    if (action.Name == ActionName.Dismiss)
        item = null;
    else if (action.Key != "new")
        Choose(Array.IndexOf(items, action.Key));
    else if (item == null)
        OpenMenu(0);
    else
        item = null;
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
