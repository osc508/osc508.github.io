#:package Osc508@0.5.1

using Osc508;

string[] options = ["Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"];

HashSet<string> ticked = ["Follow redirects", "Verify certificates"];
var focus = 0;

var client = new Client("request", Console.Out.Write) { OnAction = action => Toggle(action.Key) };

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
        if (key.Key is ConsoleKey.Spacebar)
            Toggle(options[focus]);
        else if (key.Key is ConsoleKey.Tab)
        {
            var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
            focus = (focus + step + options.Length) % options.Length;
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
    var checkboxes = options.Select((option, i) => new Element(Role.Checkbox, option)
    {
        Label = option, // without the brackets around the x
        Checked = ticked.Contains(option),
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 1, option.Length + 4, 1),
    });
    var root = new Element(Role.Group, "request") { Label = "Request options", Children = [.. checkboxes] };
    return new Tree(root) { Focus = options[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JRequest options\r\n");
    for (var i = 0; i < options.Length; i++)
    {
        var style = i == focus ? "\x1b[7m" : "";
        var mark = ticked.Contains(options[i]) ? "x" : " ";
        Console.Write($"{style}[{mark}] {options[i]}\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Toggle(string option)
{
    if (!ticked.Remove(option))
        ticked.Add(option);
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
