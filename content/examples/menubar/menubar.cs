#:package Osc508@0.4.0

using Osc508;

(string Label, string[] Items)[] menus =
[
    ("File", ["Open", "Rename", "Delete"]),
    ("Edit", ["Cut", "Copy", "Paste"]),
    ("View", ["Hidden Files", "Sort By Name", "Sort By Size"]),
];

var menu = 0; // the current one
int? item = null; // the current one in the open menu, or null when it's closed
var hiddenFiles = false;
var sort = "Sort By Name";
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

// Items that turn on and off have a role of their own, and so do items that
// belong together, where only one is on at a time.
Role RoleOf(string label) => label switch
{
    "Hidden Files" => Role.MenuItemCheckbox,
    _ when label.StartsWith("Sort") => Role.MenuItemRadio,
    _ => Role.MenuItem,
};

bool IsChecked(string label) => label == "Hidden Files" ? hiddenFiles : label == sort;

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var (title, items) = menus[menu];
    var titles = menus.Select((other, i) => new Element(Role.MenuItem, other.Label)
    {
        Label = other.Label,
        Expanded = i == menu && item != null,
        Controls = i == menu && item != null ? [$"{title} menu"] : [],
        Pos = i + 1,
        Size = menus.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(i * 6, 0, 6, 1),
    });
    List<Element> children =
    [
        new Element(Role.MenuBar, "menubar") { Label = "Main menu", Children = [.. titles] },
    ];
    if (item != null)
        children.Add(DescribeMenu());
    children.Add(new Element(Role.Status, "status") { Value = status });
    var root = new Element(Role.Group, "root") { Label = "File manager", Children = children };
    return new Tree(root) { Focus = item is { } i ? items[i] : title };
}

Element DescribeMenu()
{
    var (title, items) = menus[menu];
    var described = items.Select((label, i) => new Element(RoleOf(label), label)
    {
        Label = label,
        Checked = RoleOf(label) == Role.MenuItem ? null : IsChecked(label),
        Pos = i + 1,
        Size = items.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(menu * 6 + 1, i + 2, 18, 1),
    });
    return new Element(Role.Menu, $"{title} menu")
    {
        Label = title,
        Actions = [ActionName.Dismiss],
        Bounds = new Bounds(menu * 6, 1, 20, items.Length + 2),
        Children = [.. described],
    };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = 0; i < menus.Length; i++)
        Console.Write(Highlight($" {menus[i].Label} ", i == menu));
    DrawAt(0, 7, status);
    var col = menu * 6;
    if (item != null)
    {
        var items = menus[menu].Items;
        var line = new string('─', 18);
        DrawAt(col, 1, $"┌{line}┐");
        for (var i = 0; i < items.Length; i++)
        {
            var mark = IsChecked(items[i]) ? "*" : " ";
            DrawAt(col, i + 2, $"│{Highlight($" {mark} {items[i],-15}", i == item)}│");
        }
        DrawAt(col, items.Length + 2, $"└{line}┘");
    }
    // Leaves the terminal's own cursor on the current item, although it's hidden.
    DrawAt(col + 1, item + 2 ?? 0, "");
    if (client.Wanted)
        client.Publish(Describe());
}

string Highlight(string text, bool isCurrent) => isCurrent ? $"\x1b[7m{text}\x1b[0m" : text;

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

// Up and down. In a closed menu, down opens it on the first item and up on the last.
void MoveItem(int step)
{
    var length = menus[menu].Items.Length;
    item = item is { } i ? (i + step + length) % length : step > 0 ? 0 : length - 1;
    status = "";
}

// Left and right. An open menu closes, and the one beside it opens.
void MoveMenu(int step)
{
    menu = (menu + step + menus.Length) % menus.Length;
    if (item != null)
        item = 0;
}

void Choose(string label)
{
    var role = RoleOf(label);
    if (role == Role.MenuItemCheckbox)
        hiddenFiles = !hiddenFiles;
    if (role == Role.MenuItemRadio)
        sort = label;
    if (role == Role.MenuItem)
        status = $"{label} chosen";
    else
        status = $"{label} {(IsChecked(label) ? "on" : "off")}";
    item = null; // closes the menu
}

void OnKey(ConsoleKeyInfo key)
{
    switch (key.Key)
    {
        case ConsoleKey.UpArrow:
            MoveItem(-1);
            break;
        case ConsoleKey.DownArrow:
            MoveItem(1);
            break;
        case ConsoleKey.RightArrow:
            MoveMenu(1);
            break;
        case ConsoleKey.LeftArrow:
            MoveMenu(-1);
            break;
        case ConsoleKey.Escape:
            item = null;
            break;
        case ConsoleKey.Enter or ConsoleKey.Spacebar:
            if (item is { } i)
                Choose(menus[menu].Items[i]);
            else
                MoveItem(1);
            break;
    }
}

void OnAction(ActionRequest action)
{
    var index = Array.FindIndex(menus, other => other.Label == action.Key);
    if (action.Name == ActionName.Dismiss)
    {
        item = null;
    }
    else if (index >= 0)
    {
        var isOpen = item != null && index == menu;
        menu = index;
        item = isOpen ? null : 0;
    }
    else
    {
        Choose(action.Key);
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
