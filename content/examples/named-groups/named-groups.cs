#:package Osc508@0.4.1

using Osc508;

string[] containers = ["Website", "Backend"];
string[] keys = ["website stop", "website pause", "backend stop", "backend pause"];

var isHalted = new bool[4]; // whether each button's container is stopped, or paused
var focus = 0;

var client = new Client("containers", Console.Out.Write)
{
    OnAction = action => Press(Array.IndexOf(keys, action.Key)),
};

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
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Press(focus);
        else if (key.Key is ConsoleKey.Tab)
        {
            var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
            focus = (focus + step + keys.Length) % keys.Length;
        }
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
    var groups = containers.Select((container, i) => new Element(Role.Group, container)
    {
        Label = container, // the panel's title, without its border
        Children = [Button(i * 2), Button(i * 2 + 1)],
        Bounds = new Bounds(0, i * 3, 27, 3),
    });
    var root = new Element(Role.Group, "root") { Label = "Containers", Children = [.. groups] };
    return new Tree(root) { Focus = keys[focus] };
}

Element Button(int i) => new(Role.Button, keys[i])
{
    // Not every screen reader says which group the button is in.
    Label = $"{Text(i)} {containers[i / 2].ToLowerInvariant()}",
    Actions = [ActionName.Click],
    Bounds = new Bounds(2 + i % 2 * 12, i / 2 * 3 + 1, Text(i).Length + 4, 1),
};

// What's on the button.
string Text(int i) => i % 2 == 0
    ? isHalted[i] ? "Start" : "Stop"
    : isHalted[i] ? "Resume" : "Pause";

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    foreach (var container in containers)
    {
        Console.Write($"┌─ {container} ───────────────┐\r\n");
        Console.Write("│                         │\r\n");
        Console.Write("└─────────────────────────┘\r\n");
    }
    for (var i = 0; i < keys.Length; i++)
    {
        var style = i == focus ? "\x1b[7m" : "";
        var (row, col) = (i / 2 * 3 + 2, i % 2 * 12 + 3);
        Console.Write($"\x1b[{row};{col}H{style}[ {Text(i)} ]\x1b[0m");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Press(int i) => isHalted[i] = !isHalted[i];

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
