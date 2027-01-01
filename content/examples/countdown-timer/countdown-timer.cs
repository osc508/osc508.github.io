#:package Osc508@0.5.1

using Osc508;

const int length = 20; // seconds
var gap = TimeSpan.FromSeconds(1); // between two ticks

var left = length;
DateTime? due = null; // when the next tick is, while it's running
var focus = "start";
var status = "";

var client = new Client("tea", Console.Out.Write) { OnAction = action => Press(action.Key) };

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
client.Start();
try
{
    while (true)
    {
        Draw();
        while (!Console.KeyAvailable && !(DateTime.UtcNow >= due))
            Thread.Sleep(10);
        if (!Console.KeyAvailable)
        {
            Tick();
            continue;
        }
        if (Read() is not { } key)
            continue; // a message from the terminal
        if (key.KeyChar == '\x3') // Ctrl+C
            break;
        if (key.Key is ConsoleKey.Tab) // with or without Shift
            focus = focus == "start" ? "reset" : "start";
        else if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Press(focus);
        else if (key.KeyChar == 't')
            client.Announce(Spoken());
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
Tree Describe() => new(new Element(Role.Group, "root")
{
    Label = "Kitchen timer",
    Children =
    [
        // It isn't live, or the user would hear every second.
        new Element(Role.Timer, "timer")
        {
            Label = "Tea",
            Value = Clock(),
            Bounds = new Bounds(0, 0, 9, 1),
        },
        new Element(Role.Button, "start")
        {
            Label = due is null ? "Start" : "Pause",
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, 2, 9, 1),
        },
        new Element(Role.Button, "reset")
        {
            Label = "Reset",
            Actions = [ActionName.Click],
            Bounds = new Bounds(10, 2, 9, 1),
        },
        new Element(Role.Status, "status") { Value = status },
    ],
})
{
    Focus = focus,
};

// The time that's left, for the screen.
string Clock() => $"{left / 60}:{left % 60:00}";

// The time that's left, in words.
string Spoken() => left == 1 ? "1 second left" : $"{left} seconds left";

void Draw()
{
    string Style(string key) => key == focus ? "\x1b[7m" : "";
    Console.Write($"\x1b[H\x1b[JTea  {Clock()}\r\n\r\n");
    Console.Write($"{Style("start")}[ {(due is null ? "Start" : "Pause")} ]\x1b[0m ");
    Console.Write($"{Style("reset")}[ Reset ]\x1b[0m\r\n\r\n{status}");
    if (client.Wanted)
        client.Publish(Describe());
}

// Runs every second.
void Tick()
{
    left--;
    due += gap;
    if (left == 10)
        client.Announce(Spoken());
    if (left == 0)
    {
        due = null;
        status = "Your tea is ready";
    }
}

void Press(string key)
{
    if (key == "start" && due is not null)
    {
        due = null; // pauses it
        return;
    }
    if (key == "reset" || left == 0)
    {
        left = length;
        status = "";
    }
    due = key == "start" ? DateTime.UtcNow + gap : null;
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
