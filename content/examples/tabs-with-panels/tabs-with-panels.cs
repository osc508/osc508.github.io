#:package Osc508@0.5.1

using Osc508;

string[] tabs = ["General", "Display", "Sound"];
int[] cols = [0, 10, 20]; // where each tab starts on the screen
string[][] options =
[
    ["Save when I leave", "Check spelling"],
    ["Line numbers", "Wrap long lines"],
    ["Ring the bell", "Typing sounds"],
];

var tab = 0;
var focus = "General"; // a tab or an option
var ticked = new HashSet<string> { "Save when I leave", "Line numbers" };

var client = new Client("settings", Console.Out.Write) { OnAction = Act };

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
    var tabElements = tabs.Select((name, i) => new Element(Role.Tab, name)
    {
        Label = name,
        Selected = i == tab,
        Pos = i + 1,
        Size = tabs.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(cols[i], 0, name.Length + 2, 1),
    });
    var checkboxes = options[tab].Select((option, i) => new Element(Role.Checkbox, option)
    {
        Label = option,
        Checked = ticked.Contains(option),
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 2, option.Length + 4, 1),
    });
    var root = new Element(Role.Group, "root")
    {
        Label = "Notebook",
        Children =
        [
            new Element(Role.TabList, "tabs") { Label = "Settings", Children = [.. tabElements] },
            // Only the panel that's on the screen is in the tree.
            new Element(Role.TabPanel, $"panel {tab}")
            {
                Label = tabs[tab],
                Children = [.. checkboxes],
            },
        ],
    };
    return new Tree(root) { Focus = focus };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = 0; i < tabs.Length; i++)
    {
        var text = i == tab ? $"[{tabs[i]}]" : $" {tabs[i]} ";
        Console.Write($"\x1b[1;{cols[i] + 1}H{Style(tabs[i])}{text}\x1b[0m");
    }
    Console.Write("\r\n");
    foreach (var option in options[tab])
    {
        var mark = ticked.Contains(option) ? "x" : " ";
        Console.Write($"\r\n{Style(option)}[{mark}] {option}\x1b[0m");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

string Style(string key) => key == focus ? "\x1b[7m" : "";

void Press(ConsoleKeyInfo key)
{
    var onTabs = tabs.Contains(focus);
    if (key.Key is ConsoleKey.Tab)
        Move(key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1);
    else if (key.Key is ConsoleKey.LeftArrow && onTabs)
        Show(tab - 1);
    else if (key.Key is ConsoleKey.RightArrow && onTabs)
        Show(tab + 1);
    else if (key.Key is ConsoleKey.Spacebar && !onTabs)
        Toggle();
}

void Move(int step)
{
    string[] stops = [tabs[tab], .. options[tab]];
    focus = stops[(Array.IndexOf(stops, focus) + step + stops.Length) % stops.Length];
}

void Show(int i)
{
    tab = (i + tabs.Length) % tabs.Length;
    focus = tabs[tab];
}

void Toggle()
{
    if (!ticked.Remove(focus))
        ticked.Add(focus);
}

void Act(ActionRequest action)
{
    if (tabs.Contains(action.Key))
    {
        Show(Array.IndexOf(tabs, action.Key));
    }
    else if (options[tab].Contains(action.Key))
    {
        focus = action.Key;
        Toggle();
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
