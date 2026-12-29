#:package Osc508@0.4.0

using Osc508;

string[] files =
[
    "app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
    "package.json", "README.md", "tsconfig.json",
];

var text = "";
var caret = 0;
var isOpen = false;
var current = 0; // the option that Enter chooses
var inList = false; // whether the user has moved to it with the arrow keys

var client = new Client("file", Console.Out.Write) { OnAction = action => Choose(action.Key) };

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
        Press(key);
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
    var shown = Options();
    var active = shown.Length > 0 ? shown[current] : null;

    var children = new List<Element>
    {
        new(Role.Combobox, "file")
        {
            Label = "File",
            Value = text,
            Selection = new Selection(caret, caret),
            Expanded = shown.Length > 0,
            Controls = shown.Length > 0 ? ["options"] : [],
            ActiveDescendant = active,
            Bounds = new Bounds(6, 0, 20, 1),
        },
        new(Role.Status, "status") { Value = Status() },
    };
    if (shown.Length > 0)
    {
        var options = shown.Select((file, i) => new Element(Role.Option, file)
        {
            Label = file,
            Selected = i == current,
            Pos = i + 1,
            Size = shown.Length,
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, i + 2, 27, 1),
        });
        children.Add(new Element(Role.Listbox, "options") { Label = "File", Children = [.. options] });
    }

    var root = new Element(Role.Group, "root") { Label = "File finder", Children = children };
    return new Tree(root) { Focus = inList ? active : "file" };
}

string[] Options() => isOpen
    ? [.. files.Where(file => file.StartsWith(text, StringComparison.OrdinalIgnoreCase))]
    : [];

string Status() => (isOpen, Options().Length) switch
{
    (false, _) => "",
    (_, 0) => "No matches",
    (_, 1) => "1 match",
    (_, var count) => $"{count} matches",
};

void Draw()
{
    var lines = Options().Select((file, i) => i == current ? $"\x1b[7m> {file}\x1b[0m" : $"  {file}");
    var screen = string.Join("\r\n", [$"File: {text}", Status(), .. lines]);
    Console.Write($"\x1b[H\x1b[J{screen}\x1b[1;{7 + caret}H");
    if (client.Wanted)
        client.Publish(Describe());
}

void Choose(string file)
{
    (text, caret) = (file, file.Length);
    isOpen = inList = false;
}

void Move(int step)
{
    if (Options().Length == 0)
    {
        isOpen = true;
        current = step == 1 ? -1 : 0;
    }
    if (Options().Length is > 0 and var count)
    {
        current = (current + step + count) % count;
        inList = true;
    }
}

void Edit(string newText, int newCaret)
{
    (text, caret) = (newText, newCaret);
    isOpen = text != "";
    current = 0;
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.DownArrow or ConsoleKey.UpArrow)
    {
        Move(key.Key is ConsoleKey.DownArrow ? 1 : -1);
        return;
    }

    inList = false; // every other key goes back to the field
    var shown = Options();
    if (key.Key is ConsoleKey.Enter && shown.Length > 0)
        Choose(shown[current]);
    else if (key.Key is ConsoleKey.Escape && shown.Length > 0)
        isOpen = false;
    else if (key.Key is ConsoleKey.Escape)
        Edit("", 0);
    else if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, text.Length);
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(text.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~')
        Edit(text.Insert(caret, key.KeyChar.ToString()), caret + 1);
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
