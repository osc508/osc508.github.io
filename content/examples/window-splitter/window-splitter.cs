#:package Osc508@0.4.1

using Osc508;

(string Name, string[] Lines)[] files =
[
    ("groceries.txt", ["Oat milk and bread", "Tomatoes", "Dark chocolate"]),
    ("to-do.txt", ["Water the plants", "Call Sam", "Book a train to Malmö"]),
    ("birthdays.txt", ["Kim, 4 March", "Ada, 19 June", "Sam, 2 November"]),
];
const int total = 50; // columns for both panes
const int least = 20; // percent for the left pane
const int most = 80;
const int step = 10;

var split = 40; // percent for the left pane
var current = 0;
var onSplitter = false; // whether the focus is on the splitter instead of the list

var client = new Client("notes", Console.Out.Write) { OnAction = Act };

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the line between the panes on Windows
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
        if (key.Key is ConsoleKey.Tab) // with or without Shift
            onSplitter = !onSplitter;
        else if (onSplitter)
            PressOnSplitter(key.Key);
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
    var cols = total * split / 100;
    var options = files.Select((file, i) => new Element(Role.Option, file.Name)
    {
        Label = file.Name, // the whole name, even if the pane is too narrow for it
        Selected = i == current,
        Pos = i + 1,
        Size = files.Length,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i, cols, 1),
    });
    var (name, lines) = files[current];
    var texts = lines.Select((line, i) => new Element(Role.Text, $"line {i}") { Label = line });
    var root = new Element(Role.Region, "root")
    {
        Label = "Notes",
        Children =
        [
            new Element(Role.Listbox, "files") { Label = "Files", Children = [.. options] },
            new Element(Role.Separator, "splitter")
            {
                Label = "Files", // the pane that it makes wider
                Num = split,
                Min = least,
                Max = most,
                Step = step,
                Controls = ["files"],
                Actions = [ActionName.Increment, ActionName.Decrement],
                Bounds = new Bounds(cols, 0, 1, files.Length),
            },
            new Element(Role.Group, "preview") { Label = name, Children = [.. texts] },
        ],
    };
    return new Tree(root) { Focus = onSplitter ? "splitter" : name };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    var cols = total * split / 100;
    for (var i = 0; i < files.Length; i++)
    {
        var left = Fit($"{(i == current ? ">" : " ")} {files[i].Name}", cols);
        var right = Fit(files[current].Lines[i], total - cols);
        var style = i == current && !onSplitter ? "\x1b[7m" : "";
        var bar = onSplitter ? "\x1b[7m│" : "│";
        Console.Write($"{style}{left}\x1b[0m{bar}\x1b[0m {right}\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// Cuts the text off or adds spaces to it, so that it fills the pane.
string Fit(string text, int cols) => text.PadRight(cols)[..cols];

void Resize(int to)
{
    split = Math.Clamp(to, least, most);
}

void PressOnSplitter(ConsoleKey key)
{
    if (key is ConsoleKey.LeftArrow)
        Resize(split - step);
    else if (key is ConsoleKey.RightArrow)
        Resize(split + step);
    else if (key is ConsoleKey.Home)
        Resize(least);
    else if (key is ConsoleKey.End)
        Resize(most);
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.Increment)
        Resize(split + step);
    else if (action.Name == ActionName.Decrement)
        Resize(split - step);
    else
        current = Array.FindIndex(files, file => file.Name == action.Key);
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
