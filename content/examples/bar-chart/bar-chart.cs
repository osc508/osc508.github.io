#:package Osc508@0.5.1

using Osc508;

(string Name, int Visitors)[] days =
[
    ("Monday", 40),
    ("Tuesday", 62),
    ("Wednesday", 55),
    ("Thursday", 84),
    ("Friday", 71),
    ("Saturday", 23),
    ("Sunday", 12),
];
const string summary = "Most on Thursday, 84. Fewest on Sunday, 12.";
const string trend = "Response time, down from 180 to 95 ms over the week";
const int width = 30;

// Everything that the user can move to: the summary, the bars and the small chart below.
string[] stops = ["summary", .. days.Select(day => day.Name), "trend"];
var focus = 0;

var client = new Client("statistics", Console.Out.Write);

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the small chart on Windows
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
        if (key.Key is ConsoleKey.UpArrow)
            focus = Math.Max(focus - 1, 0);
        else if (key.Key is ConsoleKey.DownArrow)
            focus = Math.Min(focus + 1, stops.Length - 1);
        else if (key.Key is ConsoleKey.Home)
            focus = 0;
        else if (key.Key is ConsoleKey.End)
            focus = stops.Length - 1;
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
    var bars = days.Select((day, i) => new Element(Role.ListItem, day.Name)
    {
        Label = $"{day.Name}, {day.Visitors}",
        Pos = i + 1,
        Size = days.Length,
        Bounds = new Bounds(0, i + 2, width, 1),
    });
    var root = new Element(Role.Region, "root")
    {
        Label = "Website statistics",
        Children =
        [
            new Element(Role.Figure, "chart")
            {
                Label = "Visitors this week",
                Bounds = new Bounds(0, 0, summary.Length, days.Length + 2),
                Children =
                [
                    new Element(Role.Text, "summary")
                    {
                        Label = summary,
                        Bounds = new Bounds(0, 1, summary.Length, 1),
                    },
                    new Element(Role.List, "bars") { Children = [.. bars] },
                ],
            },
            new Element(Role.Image, "trend")
            {
                Label = trend,
                Bounds = new Bounds(0, days.Length + 3, width, 1),
            },
        ],
    };
    return new Tree(root) { Focus = stops[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JVisitors this week\r\n");
    DrawLine("summary", summary);
    foreach (var (day, visitors) in days)
        DrawLine(day, $"{day[..3]}  {new string('#', visitors / 4),-22}{visitors,3}");
    Console.Write("\r\n");
    DrawLine("trend", "Response time  █▇▇▅▄▂▂  95 ms");
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawLine(string key, string text)
{
    Console.Write(key == stops[focus] ? $"\x1b[7m{text}\x1b[0m\r\n" : $"{text}\r\n");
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
