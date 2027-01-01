#:package Osc508@0.5.1

using Osc508;

string[] output = ["24 tests passed", "1 test failed: login redirect"];

var isOpen = false;

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the arrows on Windows
var client = new Client("agent", Console.Out.Write) { OnAction = Act };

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
            isOpen = !isOpen;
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
    List<Element> children =
    [
        new Element(Role.Button, "call")
        {
            Label = "Ran npm test", // without the arrow in front of it
            Expanded = isOpen,
            Controls = isOpen ? ["output"] : [],
            Actions = [ActionName.Click, isOpen ? ActionName.Collapse : ActionName.Expand],
            Bounds = new Bounds(0, 0, 14, 1),
        },
    ];
    if (isOpen)
    {
        children.Add(new Element(Role.Group, "output")
        {
            Label = "Output",
            Children = output.Select((line, i) => new Element(Role.Text, line)
            {
                Label = line,
                Bounds = new Bounds(2, i + 1, line.Length, 1),
            }).ToList(),
        });
    }
    var root = new Element(Role.Group, "root") { Label = "Coding agent", Children = children };
    return new Tree(root) { Focus = "call" };
}

void Draw()
{
    Console.Write($"\x1b[H\x1b[J\x1b[7m{(isOpen ? "▾" : "▸")} Ran npm test\x1b[0m\r\n");
    if (isOpen)
    {
        foreach (var line in output)
            Console.Write($"  {line}\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Act(ActionRequest action) =>
    isOpen = action.Name == ActionName.Click ? !isOpen : action.Name == ActionName.Expand;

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
