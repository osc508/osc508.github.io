#:package Osc508@0.5.1

using Osc508;

var running = false;

var client = new Client("server", Console.Out.Write) { OnAction = _ => Press() };

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h"); // the alternate screen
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
            Press();
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?1049l");
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var button = new Element(Role.Button, "server") // the key stays the same when the label changes
    {
        Label = Label(),
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, 0, Label().Length + 4, 1),
    };
    var root = new Element(Role.Group, "root") { Label = "Dev server", Children = [button] };
    return new Tree(root) { Focus = "server" };
}

string Label() => running ? "Stop server" : "Start server";

void Draw()
{
    Console.Write($"\x1b[H\x1b[J\x1b[7m[ {Label()} ]\x1b[0m\x1b[1;3H");
    if (client.Wanted)
        client.Publish(Describe());
}

void Press() => running = !running;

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
