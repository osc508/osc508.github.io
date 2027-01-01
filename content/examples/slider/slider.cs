#:package Osc508@0.5.1

using Osc508;

string[] sliders = ["Master", "Music", "Effects"];
const int step = 5;
const int width = 35;

var volume = new Dictionary<string, int> { ["Master"] = 80, ["Music"] = 50, ["Effects"] = 65 };
var focus = 0;

var client = new Client("mixer", Console.Out.Write) { OnAction = Act };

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
        var name = sliders[focus];
        if (key.Key is ConsoleKey.RightArrow or ConsoleKey.UpArrow)
            Change(name, volume[name] + step);
        else if (key.Key is ConsoleKey.LeftArrow or ConsoleKey.DownArrow)
            Change(name, volume[name] - step);
        else if (key.Key is ConsoleKey.Home)
            Change(name, 0);
        else if (key.Key is ConsoleKey.End)
            Change(name, 100);
        else if (key.Key is ConsoleKey.Tab)
        {
            var move = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
            focus = (focus + move + sliders.Length) % sliders.Length;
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
    var elements = sliders.Select((name, i) => new Element(Role.Slider, name)
    {
        Label = name, // without the number
        Num = volume[name],
        Min = 0,
        Max = 100,
        Step = step,
        Actions = [ActionName.Increment, ActionName.Decrement],
        Bounds = new Bounds(0, i + 1, width, 1),
    });
    var root = new Element(Role.Group, "mixer") { Label = "Volume", Children = [.. elements] };
    return new Tree(root) { Focus = sliders[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JVolume\r\n");
    for (var i = 0; i < sliders.Length; i++)
    {
        var style = i == focus ? "\x1b[7m" : "";
        var number = volume[sliders[i]];
        var bar = new string('=', number / step) + "O" + new string('-', 20 - number / step);
        Console.Write($"{style}{sliders[i],-9}{bar} {number,3}%\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Change(string name, int number)
{
    volume[name] = Math.Clamp(number, 0, 100);
}

void Act(ActionRequest action)
{
    Change(action.Key, volume[action.Key] + (action.Name == ActionName.Increment ? step : -step));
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
