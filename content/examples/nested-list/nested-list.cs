#:package Osc508@0.5.1

using Osc508;

// The versions, with the newest one first.
(string Name, Note[] Notes)[] versions =
[
    ("Version 2.1",
    [
        new("Search looks inside attachments"),
        new("Sync is faster", new("Only changed notes are sent"), new("Photos wait for Wi-Fi")),
        new("Dark mode follows the system"),
    ]),
    ("Version 2.0",
    [
        new("Notes can be pinned"),
        new("Notes can be exported", new("As Markdown"), new("As PDF")),
    ]),
];

var current = 0;

var client = new Client("release-notes", Console.Out.Write);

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
        if (key.Key is ConsoleKey.RightArrow)
            current = Math.Min(current + 1, versions.Length - 1);
        else if (key.Key is ConsoleKey.LeftArrow)
            current = Math.Max(current - 1, 0);
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// An element for text on the screen.
Element Part(Role role, string text, int col, int row) =>
    new(role) { Label = text, Bounds = new Bounds(col, row, text.Length, 1) };

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var (name, notes) = versions[current];
    var row = 2;
    var heading = new Element(Role.Heading, name)
    {
        Label = name,
        Level = 1,
        Bounds = new Bounds(0, 0, name.Length, 1),
    };
    var root = new Element(Role.Region, "notes")
    {
        Label = "Release Notes",
        Children = [heading, List(notes, 2)],
    };
    return new Tree(root) { Focus = name };

    // A list of notes. The notes under a note are a list inside its item.
    Element List(Note[] notes, int col)
    {
        var items = new List<Element>();
        for (var i = 0; i < notes.Length; i++)
        {
            var (text, more) = notes[i];
            List<Element> children = [Part(Role.Text, text, col, row++)];
            if (more.Length > 0)
                children.Add(List(more, col + 2));
            items.Add(new Element(Role.ListItem, text)
            {
                Pos = i + 1,
                Size = notes.Length,
                Children = children,
            });
        }
        return new Element(Role.List) { Children = items };
    }
}

void Draw()
{
    var (name, notes) = versions[current];
    Console.Write($"\x1b[H\x1b[J\x1b[1m{name}\x1b[0m\r\n\r\n");
    DrawNotes(notes, "");
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawNotes(Note[] notes, string indent)
{
    foreach (var (text, more) in notes)
    {
        Console.Write($"{indent}- {text}\r\n");
        DrawNotes(more, indent + "  ");
    }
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

// A note, with the notes under it.
record Note(string Text, params Note[] Notes);
