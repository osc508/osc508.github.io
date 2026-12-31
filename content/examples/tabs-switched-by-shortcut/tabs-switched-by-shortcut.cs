#:package Osc508@0.5.0

using Osc508;

string[] tabs = ["Local branches", "Remotes", "Tags"];
int[] cols = [0, 17, 27]; // where each tab starts on the screen
string[][] items =
[
    ["main", "login-redirect", "dark-mode"],
    ["origin", "upstream"],
    ["v1.0.0", "v1.1.0", "v2.0.0"],
];

var tab = 0;
int[] current = [0, 0, 0]; // the item that the user is on in each tab

var client = new Client("branches", Console.Out.Write) { OnAction = Act };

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
        if (key.KeyChar == '[')
            tab = (tab + tabs.Length - 1) % tabs.Length;
        else if (key.KeyChar == ']')
            tab = (tab + 1) % tabs.Length;
        else if (key.Key is ConsoleKey.UpArrow)
            current[tab] = Math.Max(current[tab] - 1, 0);
        else if (key.Key is ConsoleKey.DownArrow)
            current[tab] = Math.Min(current[tab] + 1, items[tab].Length - 1);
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
    var tabElements = tabs.Select((name, i) => new Element(Role.Tab, $"tab {i}")
    {
        Label = name,
        Selected = i == tab,
        Pos = i + 1,
        Size = tabs.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(cols[i], 0, name.Length + 2, 1),
    });
    var options = items[tab].Select((item, i) => new Element(Role.Option, item)
    {
        Label = item,
        Selected = i == current[tab],
        Pos = i + 1,
        Size = items[tab].Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 2, item.Length + 2, 1),
    });
    var root = new Element(Role.Group, "root")
    {
        Label = "Repository",
        Children =
        [
            new Element(Role.TabList, "tabs") { Label = "Branches", Children = [.. tabElements] },
            // The list has the tab's name, because the focus never goes to the tab.
            new Element(Role.Listbox, tabs[tab]) { Label = tabs[tab], Children = [.. options] },
        ],
    };
    return new Tree(root) { Focus = items[tab][current[tab]] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = 0; i < tabs.Length; i++)
    {
        var style = i == tab ? "\x1b[7m" : "";
        Console.Write($"\x1b[1;{cols[i] + 1}H{style} {tabs[i]} \x1b[0m");
    }
    Console.Write("\r\n");
    for (var i = 0; i < items[tab].Length; i++)
        Console.Write($"\r\n{(i == current[tab] ? ">" : " ")} {items[tab][i]}");
    if (client.Wanted)
        client.Publish(Describe());
}

void Act(ActionRequest action)
{
    if (action.Key.StartsWith("tab "))
        tab = int.Parse(action.Key[4..]);
    else if (Array.IndexOf(items[tab], action.Key) is >= 0 and var i)
        current[tab] = i;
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
