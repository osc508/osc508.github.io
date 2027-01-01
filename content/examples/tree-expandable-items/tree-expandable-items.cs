#:package Osc508@0.5.1

using Osc508;

Item[] files =
[
    new("src", null) { IsOpen = false },
    new("components", 0) { IsOpen = false },
    new("button.tsx", 1),
    new("menu.tsx", 1),
    new("app.ts", 0),
    new("login.ts", 0),
    new("tests", null) { IsOpen = false },
    new("login.test.ts", 6),
    new("package.json", null),
    new("README.md", null),
];

var current = 0;
var status = "";

var client = new Client("files", Console.Out.Write) { OnAction = Act };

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
                Move(-1);
                break;
            case ConsoleKey.DownArrow:
                Move(1);
                break;
            case ConsoleKey.RightArrow:
                Right();
                break;
            case ConsoleKey.LeftArrow:
                Left();
                break;
            case ConsoleKey.Home:
                Move(-files.Length);
                break;
            case ConsoleKey.End:
                Move(files.Length);
                break;
            case ConsoleKey.Enter:
                Enter();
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

// The files and folders on the screen, which are the ones in open folders.
List<int> Rows() => Enumerable.Range(0, files.Length).Where(IsShown).ToList();

bool IsShown(int i) =>
    files[i].Folder is not { } folder || (files[folder].IsOpen == true && IsShown(folder));

int Level(int i) => files[i].Folder is { } folder ? Level(folder) + 1 : 1;

// Describes what's in a folder. What's in an open folder goes inside its element.
List<Element> DescribeItems(int? folder = null)
{
    var inside = Enumerable.Range(0, files.Length).Where(i => files[i].Folder == folder).ToList();
    return inside.Select((i, index) => new Element(Role.TreeItem, files[i].Name)
    {
        Label = files[i].Name,
        Expanded = files[i].IsOpen, // null for a file
        Selected = i == current,
        Level = Level(i),
        Pos = index + 1,
        Size = inside.Count,
        Actions = files[i].IsOpen switch
        {
            null => [ActionName.Click],
            true => [ActionName.Click, ActionName.Collapse],
            false => [ActionName.Click, ActionName.Expand],
        },
        Bounds = new Bounds(0, Rows().IndexOf(i) + 1, 26, 1),
        Children = files[i].IsOpen == true ? DescribeItems(i) : [],
    }).ToList();
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var root = new Element(Role.Group, "root")
    {
        Label = "File explorer",
        Children =
        [
            new Element(Role.Tree, "files") { Label = "Files", Children = DescribeItems() },
            new Element(Role.Status, "status") { Value = status },
        ],
    };
    return new Tree(root) { Focus = files[current].Name };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J┌─ Files ────────────────┐\r\n");
    foreach (var i in Rows())
    {
        var marker = i == current ? ">" : " ";
        var icon = files[i].IsOpen switch { null => " ", true => "-", false => "+" };
        var text = new string(' ', 2 * (Level(i) - 1)) + $"{icon} {files[i].Name}";
        Console.Write($"│ {marker} {text,-20} │\r\n");
    }
    Console.Write("└────────────────────────┘\r\n");
    Console.Write(status);
    if (client.Wanted)
        client.Publish(Describe());
}

void Move(int step)
{
    var rows = Rows();
    current = rows[Math.Clamp(rows.IndexOf(current) + step, 0, rows.Count - 1)];
}

void Right()
{
    if (files[current].IsOpen == true)
        Move(1); // to the first file in the folder
    else if (files[current].IsOpen == false)
        files[current].IsOpen = true;
}

void Left()
{
    if (files[current].IsOpen == true)
        files[current].IsOpen = false;
    else
        current = files[current].Folder ?? current;
}

void Enter()
{
    if (files[current].IsOpen is { } isOpen)
        files[current].IsOpen = !isOpen;
    else
        status = $"Opened {files[current].Name}";
}

void Act(ActionRequest action)
{
    current = Array.FindIndex(files, file => file.Name == action.Key);
    if (action.Name == ActionName.Click)
        Enter();
    else
        files[current].IsOpen = action.Name == ActionName.Expand;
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

// A file, or a folder if IsOpen isn't null. Folder is the number of the folder it's in.
record Item(string Name, int? Folder)
{
    public bool? IsOpen { get; set; }
}
