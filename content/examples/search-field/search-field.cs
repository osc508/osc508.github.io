#:package Osc508@0.4.1

using Osc508;

string[] notes =
[
    "Book list",
    "Bread recipe",
    "Budget for May",
    "Garden plan",
    "Holiday packing list",
    "Meeting with Sam",
    "Packing for Oslo",
    "Piano practice",
];
const int Left = 8; // where the field starts
const int Width = 24; // of the field

var text = "";
var caret = 0; // in the field
var inList = false; // whether the focus is in the list instead of the field
var current = 0; // the note that the focus is on there
var opened = "";

var client = new Client("notebook", Console.Out.Write) { OnAction = Act };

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
        if (inList)
            PressInList(key);
        else
            PressInField(key);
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
    var shown = Matches();
    List<Element> children =
    [
        new Element(Role.Searchbox, "search")
        {
            Label = "Search",
            Value = text,
            Selection = inList ? null : new Selection(caret, caret),
            Controls = shown.Length > 0 ? ["notes"] : [],
            Actions = [ActionName.Focus],
            Bounds = new Bounds(Left, 0, Width, 1),
        },
        new Element(Role.Status, "status") { Value = Status() },
    ];
    if (shown.Length > 0)
    {
        var options = shown.Select((note, i) => new Element(Role.Option, note)
        {
            Label = note,
            Selected = inList && i == current,
            Pos = i + 1,
            Size = shown.Length,
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, i + 3, Left + Width, 1),
        });
        var list = new Element(Role.Listbox, "notes") { Label = "Notes", Children = [.. options] };
        children.Add(list);
    }
    var root = new Element(Role.Group, "root") { Label = "Notebook", Children = children };
    return new Tree(root) { Focus = inList ? shown[current] : "search" };
}

// The notes that have the text in their name.
string[] Matches() =>
    [.. notes.Where(note => note.Contains(text, StringComparison.OrdinalIgnoreCase))];

string Status() => (opened, Matches().Length) switch
{
    ("", 0) => "No notes",
    ("", 1) => "1 note",
    ("", var count) => $"{count} notes",
    _ => $"Opened {opened}",
};

void Draw()
{
    Console.Write($"\x1b[H\x1b[JSearch: \x1b[4m{text,-Width}\x1b[0m\r\n{Status()}\r\n");
    foreach (var (i, note) in Matches().Index())
        Console.Write(inList && i == current ? $"\r\n\x1b[7m> {note}\x1b[0m" : $"\r\n  {note}");
    // Leaves the cursor where the focus is.
    Console.Write(inList ? $"\x1b[{current + 4};1H" : $"\x1b[1;{Left + caret + 1}H");
    if (client.Wanted)
        client.Publish(Describe());
}

void Edit(string newText, int newCaret)
{
    if (newText.Length >= Width)
        return;
    text = newText;
    caret = newCaret;
    current = 0;
    opened = "";
}

void PressInList(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.UpArrow)
        current = Math.Max(current - 1, 0);
    else if (key.Key is ConsoleKey.DownArrow)
        current = Math.Min(current + 1, Matches().Length - 1);
    else if (key.Key is ConsoleKey.Enter)
        opened = Matches()[current];
    else if (key.Key is ConsoleKey.Tab or ConsoleKey.Escape || key.KeyChar == '/')
        inList = false;
}

void PressInField(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab or ConsoleKey.DownArrow)
        inList = Matches().Length > 0;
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

void Act(ActionRequest action)
{
    inList = action.Name == ActionName.Click;
    if (!inList)
        return;
    current = Array.IndexOf(Matches(), action.Key);
    opened = action.Key;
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
