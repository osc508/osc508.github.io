#:package Osc508@0.4.1

using Osc508;

string[] options = ["Typical", "Minimal", "Custom"];

var ticked = 0;
var onButton = false; // or else the focus is on the checked option
var status = "";

var client = new Client("installer", Console.Out.Write) { OnAction = Act };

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
        Press(key.Key);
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
    var radios = options.Select((option, i) => new Element(Role.Radio, option)
    {
        Label = option, // without the brackets around the *
        Checked = i == ticked,
        Pos = i + 1,
        Size = options.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 1, option.Length + 4, 1),
    });
    return new(new Element(Role.Group, "root")
    {
        Label = "Installer",
        Children =
        [
            new Element(Role.RadioGroup, "type") { Label = "Install type", Children = [.. radios] },
            new Element(Role.Button, "next")
            {
                Label = "Next",
                Actions = [ActionName.Click],
                Bounds = new Bounds(0, 5, 8, 1),
            },
            new Element(Role.Status, "status") { Value = status },
        ],
    })
    {
        Focus = onButton ? "next" : options[ticked],
    };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JInstall type\r\n");
    for (var i = 0; i < options.Length; i++)
    {
        var style = i == ticked && !onButton ? "\x1b[7m" : "";
        var mark = i == ticked ? "*" : " ";
        Console.Write($"{style}({mark}) {options[i]}\x1b[0m\r\n");
    }
    Console.Write($"\r\n{(onButton ? "\x1b[7m" : "")}[ Next ]\x1b[0m\r\n\r\n{status}");
    Console.Write($"\x1b[{(onButton ? 6 : ticked + 2)};2H"); // the hidden cursor follows the focus
    if (client.Wanted)
        client.Publish(Describe());
}

void Check(int i)
{
    ticked = i;
    onButton = false;
    status = "";
}

void Next()
{
    // A real program would go to the next step.
    status = $"Chosen: {options[ticked]}";
}

// Space does nothing on an option, because the one with the focus is always checked.
void Press(ConsoleKey key)
{
    if (key is ConsoleKey.Tab) // with or without Shift
        onButton = !onButton;
    else if (onButton)
    {
        if (key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Next();
    }
    else if (key is ConsoleKey.UpArrow or ConsoleKey.LeftArrow)
        Check((ticked + options.Length - 1) % options.Length);
    else if (key is ConsoleKey.DownArrow or ConsoleKey.RightArrow)
        Check((ticked + 1) % options.Length);
}

void Act(ActionRequest action)
{
    if (action.Key == "next")
        Next();
    else
        Check(Array.IndexOf(options, action.Key));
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
