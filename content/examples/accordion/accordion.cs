#:package Osc508@0.5.0

using Osc508;

(string Name, string[] Settings)[] sections =
[
    ("Appearance", ["Dark theme", "Compact rows"]),
    ("Editor", ["Word wrap", "Line numbers"]),
    ("Privacy", ["Crash reports", "Usage statistics"]),
];

// The settings that are on, and the sections that are open.
var on = new HashSet<string> { "Word wrap" };
var focus = "Appearance";

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the arrows on Windows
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
        if (key.Key is ConsoleKey.Spacebar || (key.Key is ConsoleKey.Enter && IsSection(focus)))
            Toggle(focus);
        else if (key.Key is ConsoleKey.Tab)
            Move(key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1);
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// What's on the screen: the headings, and the settings in open sections.
List<string> Rows()
{
    List<string> rows = [];
    foreach (var (section, settings) in sections)
    {
        rows.Add(section);
        if (on.Contains(section))
            rows.AddRange(settings);
    }
    return rows;
}

bool IsSection(string row) => sections.Any(section => section.Name == row);

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    List<Element> children = [];
    foreach (var (section, settings) in sections)
    {
        var isOpen = on.Contains(section);
        var panel = $"{section} settings";
        var button = new Element(Role.Button, section)
        {
            Label = section, // without the arrow in front of it
            Expanded = isOpen,
            Controls = isOpen ? [panel] : [],
            Actions = [ActionName.Click, isOpen ? ActionName.Collapse : ActionName.Expand],
            Bounds = new Bounds(0, Rows().IndexOf(section) + 1, section.Length + 2, 1),
        };
        children.Add(new Element(Role.Heading, $"{section} heading")
        {
            Level = 1,
            Children = [button],
        });
        if (isOpen)
        {
            children.Add(new Element(Role.Region, panel)
            {
                Label = section,
                Children = settings.Select(DescribeSetting).ToList(),
            });
        }
    }
    var root = new Element(Role.Group, "root") { Label = "Settings", Children = children };
    return new Tree(root) { Focus = focus };
}

Element DescribeSetting(string setting) => new(Role.Checkbox, setting)
{
    Label = setting,
    Checked = on.Contains(setting),
    Actions = [ActionName.Click],
    Bounds = new Bounds(2, Rows().IndexOf(setting) + 1, setting.Length + 4, 1),
};

void Draw()
{
    Console.Write("\x1b[H\x1b[JSettings\r\n");
    foreach (var row in Rows())
    {
        var (indent, mark) = IsSection(row)
            ? ("", on.Contains(row) ? "▾" : "▸")
            : ("  ", on.Contains(row) ? "[x]" : "[ ]");
        Console.Write($"{indent}{(row == focus ? "\x1b[7m" : "")}{mark} {row}\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Move(int step)
{
    var rows = Rows();
    focus = rows[(rows.IndexOf(focus) + step + rows.Count) % rows.Count];
}

// Opens or closes a section, or changes a setting.
void Toggle(string key)
{
    if (!on.Remove(key))
        on.Add(key);
}

void Act(ActionRequest action)
{
    focus = action.Key;
    if (action.Name == ActionName.Click)
        Toggle(focus);
    else if (action.Name == ActionName.Expand)
        on.Add(focus);
    else
        on.Remove(focus);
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
