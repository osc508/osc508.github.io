#:package Osc508@0.4.0

using Osc508;

const int Width = 40; // of the bar on the screen
const int Size = 5; // of the part that moves while the length isn't known
var gap = TimeSpan.FromMilliseconds(250); // between two frames

var status = "";
var percent = 0;
var frames = 0; // since the install started
var next = DateTime.MaxValue; // when the next frame is

var client = new Client("updater", Console.Out.Write) { OnAction = _ => Update() };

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
            Update();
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
    var children = new List<Element>
    {
        new(Role.Button, "update")
        {
            Label = "Update",
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, 0, 10, 1),
        },
        // Says what's happening, but not how far along it is.
        new(Role.Status, "status") { Value = status, Bounds = new Bounds(0, 2, Width, 1) },
    };
    if (status == "Downloading")
        children.Add(new Element(Role.ProgressBar, "download")
        {
            Label = "Download",
            Num = percent,
            Min = 0,
            Max = 100,
            Bounds = new Bounds(0, 3, Width, 1),
        });
    if (status == "Installing")
        // Without a number, because nobody knows how long it takes.
        children.Add(new Element(Role.ProgressBar, "install")
        {
            Label = "Install",
            Bounds = new Bounds(0, 3, Width, 1),
        });
    var root = new Element(Role.Group, "root") { Label = "Updater", Children = [.. children] };
    return new Tree(root) { Focus = "update" };
}

// The bar on the screen.
string Bar()
{
    if (status == "Downloading")
    {
        var full = percent * Width / 100;
        return new string('#', full) + new string('-', Width - full) + $" {percent}%";
    }
    if (status == "Installing")
    {
        var start = frames % (Width - Size + 1);
        return new string('-', start) + new string('#', Size) + new string('-', Width - Size - start);
    }
    return "";
}

void Draw()
{
    Console.Write($"\x1b[H\x1b[J\x1b[7m[ Update ]\x1b[0m\r\n\r\n{status}\r\n{Bar()}");
    if (client.Wanted)
        client.Publish(Describe());
}

bool IsBusy() => status is "Downloading" or "Installing";

void Update()
{
    if (IsBusy())
        return;
    status = "Downloading";
    percent = 0;
    frames = 0;
    next = DateTime.UtcNow + gap;
}

// Runs several times a second while there's something to wait for.
void Tick()
{
    if (percent < 100)
    {
        percent += 2;
    }
    else if (status == "Downloading")
    {
        // Shows 100% for one frame first, so that it's read out.
        status = "Installing";
    }
    else
    {
        frames++;
        if (frames == 20)
            status = "Update installed";
    }
    next = IsBusy() ? DateTime.UtcNow + gap : DateTime.MaxValue;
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
