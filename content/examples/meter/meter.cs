#:package Osc508@0.4.1

using Osc508;

string[] meters = ["CPU", "Memory", "Disk"];
// A real program would ask the system for these. Each line is one reading.
int[][] readings =
[
    [30, 72, 55],
    [45, 81, 55],
    [38, 92, 56],
    [60, 94, 56],
    [35, 78, 56],
];
var gap = TimeSpan.FromSeconds(3); // between two readings
const int high = 90;
const int width = 33;

var reading = 0;
var focus = 0;

var client = new Client("monitor", Console.Out.Write);

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
client.Start();
var due = DateTime.UtcNow + gap; // when the next reading is
try
{
    while (true)
    {
        Draw();
        while (!Console.KeyAvailable && DateTime.UtcNow < due)
            Thread.Sleep(10);
        if (!Console.KeyAvailable)
        {
            reading = (reading + 1) % readings.Length;
            due += gap;
            continue;
        }
        if (Read() is not { } key)
            continue; // a message from the terminal
        if (key.KeyChar == '\x3') // Ctrl+C
            break;
        if (key.Key is ConsoleKey.UpArrow)
            focus = Math.Max(focus - 1, 0);
        else if (key.Key is ConsoleKey.DownArrow)
            focus = Math.Min(focus + 1, meters.Length - 1);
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
    var elements = meters.Select((name, i) => new Element(Role.Meter, name)
    {
        Label = name, // without the number
        Description = IsHigh(i) ? "Almost full" : null, // it's red on the screen
        Num = readings[reading][i],
        Min = 0,
        Max = 100,
        Bounds = new Bounds(0, i + 1, width, 1),
    });
    var root = new Element(Role.Group, "root")
    {
        Label = "Server",
        Children = [.. elements, new Element(Role.Status, "status") { Value = Status() }],
    };
    return new Tree(root) { Focus = meters[focus] };
}

bool IsHigh(int i) => readings[reading][i] >= high;

string Status()
{
    var i = Array.FindIndex(readings[reading], number => number >= high);
    return i == -1 ? "" : $"{meters[i]} is almost full";
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JServer\r\n");
    for (var i = 0; i < meters.Length; i++)
    {
        var number = readings[reading][i];
        var bar = new string('#', number / 5) + new string('-', 20 - number / 5);
        var style = (i == focus ? "\x1b[7m" : "") + (IsHigh(i) ? "\x1b[31m" : "");
        Console.Write($"{style}{meters[i],-8}{bar} {number,3}%\x1b[0m\r\n");
    }
    Console.Write($"\r\n{Status()}");
    if (client.Wanted)
        client.Publish(Describe());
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
