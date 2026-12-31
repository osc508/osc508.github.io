#:package Osc508@0.4.1

using Osc508;

string[] steps =
[
    "Built in 12 seconds",
    "All 48 tests passed",
    "Uploaded 3 files",
    "Deploy finished",
];
var gap = TimeSpan.FromSeconds(3); // between two steps

var log = new List<string>();
var isDeploying = false;
var next = DateTime.MaxValue; // when the next step is done

var client = new Client("deploy", Console.Out.Write) { OnAction = _ => Deploy() };

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h\x1b[?25l"); // the alternate screen, without a cursor
client.Start();
try
{
    while (true)
    {
        Draw();
        while (!Console.KeyAvailable && DateTime.UtcNow < next)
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
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Deploy();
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
    var lines = log.Select((line, i) => new Element(Role.Text, $"line {i}")
    {
        Label = line,
        Bounds = new Bounds(0, i + 2, line.Length, 1),
    });
    var root = new Element(Role.Group, "root")
    {
        Label = "Website",
        Children =
        [
            new Element(Role.Button, "deploy")
            {
                Label = "Deploy",
                Actions = [ActionName.Click],
                Bounds = new Bounds(0, 0, 10, 1),
            },
            // It isn't live. Each new line is announced by itself instead.
            new Element(Role.Log, "log") { Label = "Progress", Children = [.. lines] },
        ],
    };
    return new Tree(root) { Focus = "deploy" };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n");
    foreach (var line in log)
        Console.Write($"\r\n{line}");
    if (client.Wanted)
        client.Publish(Describe());
}

void Deploy()
{
    if (isDeploying)
        return;
    log.Clear();
    isDeploying = true;
    next = DateTime.UtcNow + gap;
}

// Runs when a step is done.
void Tick()
{
    var line = steps[log.Count];
    log.Add(line);
    client.Announce(line);
    isDeploying = log.Count < steps.Length;
    next = isDeploying ? DateTime.UtcNow + gap : DateTime.MaxValue;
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
