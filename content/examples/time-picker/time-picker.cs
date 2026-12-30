#:package Osc508@0.4.0

using Osc508;

string[] names = ["Hours", "Minutes"];
int[] highest = [23, 59];
const int width = 13;

int[] values = [7, 30];
var focus = 0;

var client = new Client("alarm", Console.Out.Write) { OnAction = Act };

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
        switch (key.Key)
        {
            case ConsoleKey.Tab: // also Shift+Tab
                focus = 1 - focus;
                break;
            case ConsoleKey.UpArrow:
                Change(1);
                break;
            case ConsoleKey.DownArrow:
                Change(-1);
                break;
            case ConsoleKey.PageUp:
                Change(5);
                break;
            case ConsoleKey.PageDown:
                Change(-5);
                break;
            case ConsoleKey.Home:
                values[focus] = 0;
                break;
            case ConsoleKey.End:
                values[focus] = highest[focus];
                break;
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
    var fields = names.Select((name, i) => new Element(Role.SpinButton, name)
    {
        Label = name,
        Num = values[i], // a number, so without the zero in "07"
        Min = 0,
        Max = highest[i],
        Step = 1,
        Actions = [ActionName.Increment, ActionName.Decrement],
        Bounds = new Bounds(0, i + 1, width, 1),
    });
    var root = new Element(Role.Group, "alarm")
    {
        Label = "Alarm",
        Children = [.. fields],
    };
    return new Tree(root) { Focus = names[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JAlarm\r\n");
    for (var i = 0; i < names.Length; i++)
    {
        var style = i == focus ? "\x1b[7m" : "";
        Console.Write($"{style}{names[i],-9}[{values[i]:00}]\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// Goes around at both ends: after 59 comes 0.
void Change(int step)
{
    var count = highest[focus] + 1;
    values[focus] = (values[focus] + step + count) % count;
}

void Act(ActionRequest action)
{
    focus = Array.IndexOf(names, action.Key);
    Change(action.Name == ActionName.Increment ? 1 : -1);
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
