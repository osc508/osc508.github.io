#:package Osc508@0.5.1

using Osc508;

Commit[] commits =
[
    new("4e0e2c1", "Ada", "Fix login redirect"),
    new("c5ff174", "Sam", "Add dark mode"),
    new("91b3d07", "Ada", "Speed up search"),
    new("e27a6f5", "Kim", "Update the install guide"),
    new("0d48c9b", "Sam", "Remove unused icons"),
    new("7fa15e2", "Kim", "Sort invoices by date"),
    new("b60c83d", "Ada", "Handle empty passwords"),
    new("3c9e7a4", "Sam", "Translate the menu"),
    new("a8d2f16", "Kim", "Cache profile pictures"),
    new("5b71e0c", "Ada", "Create the project"),
];
const int Rows = 5; // how many commits fit on the screen

var current = 0;
var top = 0; // the first commit on the screen
var status = "";

var client = new Client("commits", Console.Out.Write) { OnAction = Act };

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
        switch (key.Key)
        {
            case ConsoleKey.UpArrow:
                Move(current - 1);
                break;
            case ConsoleKey.DownArrow:
                Move(current + 1);
                break;
            case ConsoleKey.Home:
                Move(0);
                break;
            case ConsoleKey.End:
                Move(commits.Length - 1);
                break;
            case ConsoleKey.Enter:
                Pick();
                break;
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
    var options = new List<Element>();
    for (var i = top; i < top + Rows; i++) // only the commits on the screen
    {
        var commit = commits[i];
        options.Add(new Element(Role.Option, commit.Id)
        {
            Label = commit.Message,
            Description = $"{commit.Author}, {commit.Id}",
            Selected = i == current,
            Pos = i + 1,
            Size = commits.Length,
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, i - top + 1, 44, 1),
        });
    }
    var root = new Element(Role.Group, "root")
    {
        Label = "Commit picker",
        Children =
        [
            new Element(Role.Listbox, "commits") { Label = "Commits", Children = options },
            new Element(Role.Status, "status") { Value = status },
        ],
    };
    return new Tree(root) { Focus = commits[current].Id };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J┌─ Commits ────────────────────────────────┐\r\n");
    for (var i = top; i < top + Rows; i++)
    {
        var marker = i == current ? ">" : " ";
        Console.Write($"│ {marker} {commits[i].Id} {commits[i].Author} {commits[i].Message,-26} │\r\n");
    }
    Console.Write("└──────────────────────────────────────────┘\r\n");
    Console.Write(status);
    if (client.Wanted)
        client.Publish(Describe());
}

void Move(int to)
{
    current = Math.Clamp(to, 0, commits.Length - 1);
    top = Math.Max(current - Rows + 1, Math.Min(top, current)); // scrolls it into view
}

void Pick() => status = $"Checked out {commits[current].Id}";

void Act(ActionRequest action)
{
    Move(Array.FindIndex(commits, commit => commit.Id == action.Key));
    Pick();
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

record Commit(string Id, string Author, string Message);
