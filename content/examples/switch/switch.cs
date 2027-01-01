#:package Osc508@0.5.1

using Osc508;

string[] settings = ["Line numbers", "Word wrap", "Autosave"];
const int width = 23;

HashSet<string> on = ["Line numbers"];
var focus = 0;

var client = new Client("settings", Console.Out.Write) { OnAction = action => Toggle(action.Key) };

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
            Toggle(settings[focus]);
        else if (key.Key is ConsoleKey.Tab)
        {
            var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
            focus = (focus + step + settings.Length) % settings.Length;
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
    var switches = settings.Select((setting, i) => new Element(Role.Switch, setting)
    {
        Label = setting, // without "On" or "Off"
        Checked = on.Contains(setting),
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 1, width, 1),
    });
    var root = new Element(Role.Group, "settings") { Label = "Settings", Children = [.. switches] };
    return new Tree(root) { Focus = settings[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JSettings\r\n");
    for (var i = 0; i < settings.Length; i++)
    {
        var style = i == focus ? "\x1b[7m" : "";
        var state = on.Contains(settings[i]) ? "(  O) On " : "(O  ) Off";
        Console.Write($"{style}{settings[i],-14}{state}\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Toggle(string setting)
{
    if (!on.Remove(setting))
        on.Add(setting);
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
