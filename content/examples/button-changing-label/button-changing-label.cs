#:package Osc508@0.4.0
using Osc508;

var running = false;

var client = new Client("server", Console.Write);
client.OnDemand = Draw;
client.OnAction = _ => Press();

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h"); // the alternate screen
client.Start();
Draw();
try
{
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (client.Feed(key.KeyChar.ToString()))
            continue; // the end of a message from the terminal
        if (key.KeyChar == '\x03') // Ctrl+C
            break;
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Press();
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        client.Feed(Console.ReadKey(intercept: true).KeyChar.ToString());
    Console.Write("\x1b[?1049l");
}

string Label() => running ? "Stop server" : "Start server";

void Draw()
{
    Console.Write($"\x1b[H\x1b[J\x1b[7m[ {Label()} ]\x1b[0m\x1b[1;3H");
    if (client.Wanted)
        client.Publish(Describe());
}

void Press()
{
    running = !running;
    Draw();
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var button = new Element(Role.Button, key: "server") // stays the same when the label changes
    {
        Label = Label(),
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, 0, Label().Length + 4, 1),
    };
    var root = new Element(Role.Group, key: "root") { Label = "Dev server", Children = [button] };
    return new Tree(root) { Focus = "server" };
}
