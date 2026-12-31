#:package Osc508@0.4.1

using Osc508;

string[] files = ["README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"];

HashSet<string> ticked = ["package.json"];
var current = 0;

var client = new Client("files", Console.Out.Write) { OnAction = action => Toggle(action.Key) };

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
            Toggle(files[current]);
        else if (key.Key is ConsoleKey.UpArrow)
            current = Math.Max(current - 1, 0);
        else if (key.Key is ConsoleKey.DownArrow)
            current = Math.Min(current + 1, files.Length - 1);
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
    var options = files.Select((file, i) => new Element(Role.Option, file)
    {
        Label = file, // without the brackets around the x
        Selected = i == current, // the option that the user is on
        Checked = ticked.Contains(file), // whether its box is ticked
        Pos = i + 1,
        Size = files.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 1, file.Length + 6, 1),
    });
    var root = new Element(Role.Listbox, "files") { Label = "Files to commit", Children = [.. options] };
    return new Tree(root) { Focus = files[current] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[JFiles to commit\r\n");
    for (var i = 0; i < files.Length; i++)
    {
        var marker = i == current ? ">" : " ";
        var mark = ticked.Contains(files[i]) ? "x" : " ";
        Console.Write($"{marker} [{mark}] {files[i]}\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

void Toggle(string file)
{
    if (!ticked.Remove(file))
        ticked.Add(file);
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
