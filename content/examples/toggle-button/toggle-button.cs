#:package Osc508@0.5.1

using Osc508;

string[] styles = ["Bold", "Italic", "Underline"];

HashSet<string> on = ["Bold"];
var focus = 0;

var client = new Client("formatting", Console.Out.Write) { OnAction = action => Toggle(action.Key) };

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
            Toggle(styles[focus]);
        else if (key.Key is ConsoleKey.Tab)
        {
            var step = key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1;
            focus = (focus + step + styles.Length) % styles.Length;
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
    var buttons = new List<Element>();
    var col = 0;
    foreach (var style in styles)
    {
        var width = style.Length + 4;
        buttons.Add(new Element(Role.Button, style)
        {
            Label = style, // without the asterisks
            Pressed = on.Contains(style), // also when it's false
            Actions = [ActionName.Click],
            Bounds = new Bounds(col, 1, width, 1),
        });
        col += width + 1;
    }
    var root = new Element(Role.Group, "formatting") { Label = "Formatting", Children = buttons };
    return new Tree(root) { Focus = styles[focus] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JFormatting\r\n");
    for (var i = 0; i < styles.Length; i++)
    {
        var colour = i == focus ? "\x1b[7m" : "";
        var mark = on.Contains(styles[i]) ? "*" : " ";
        Console.Write($"{colour}[{mark}{styles[i]}{mark}]\x1b[0m ");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Toggle(string style)
{
    if (!on.Remove(style))
        on.Add(style);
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
