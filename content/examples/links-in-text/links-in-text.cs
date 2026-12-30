#:package Osc508@0.4.0

using Osc508;

Dictionary<string, Paragraph[]> pages = new()
{
    ["Syncing Notes"] =
    [
        new("Notes sync every hour, and you can ", "work offline", " in between.", "Working Offline"),
        new("If two devices changed a note, ", "choose a version", " to keep.", "Choosing A Version"),
    ],
    ["Working Offline"] =
    [
        new("Once you're online, ", "sync your notes", " to send your changes.", "Syncing Notes"),
    ],
    ["Choosing A Version"] =
    [
        new("Both versions stay until you ", "sync your notes", " again.", "Syncing Notes"),
    ],
};

var page = "Syncing Notes";
var focus = 0; // 0 is the heading, 1 is the first link

var client = new Client("help", Console.Out.Write) { OnAction = action => Follow(action.Key) };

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
        var links = pages[page];
        if (key.Key is ConsoleKey.Enter && focus > 0)
            Follow(links[focus - 1].Link);
        else if (key.Key is ConsoleKey.Tab && key.Modifiers.HasFlag(ConsoleModifiers.Shift))
            focus = focus > 1 ? focus - 1 : links.Length;
        else if (key.Key is ConsoleKey.Tab)
            focus = focus % links.Length + 1;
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
    new(role, text) { Label = text, Bounds = new Bounds(col, row, text.Length, 1) };

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var heading = Part(Role.Heading, page, 0, 0);
    heading.Level = 1;
    var paragraphs = pages[page].Select((paragraph, i) =>
    {
        var (before, link, after, _) = paragraph;
        var row = i + 2;
        var element = Part(Role.Link, link, before.Length, row);
        element.Actions = [ActionName.Click];
        return new Element(Role.Paragraph, $"row {row}")
        {
            Children =
            [
                Part(Role.Text, before, 0, row),
                element,
                Part(Role.Text, after, before.Length + link.Length, row),
            ],
        };
    });
    var root = new Element(Role.Region, "help")
    {
        Label = "Help",
        Children = [heading, .. paragraphs],
    };
    return new Tree(root) { Focus = focus > 0 ? pages[page][focus - 1].Link : page };
}

void Draw()
{
    Console.Write($"\x1b[H\x1b[J\x1b[1m{page}\x1b[0m\r\n\r\n");
    for (var i = 0; i < pages[page].Length; i++)
    {
        var (before, link, after, _) = pages[page][i];
        var style = i + 1 == focus ? "\x1b[7m" : "\x1b[4m";
        Console.Write($"{before}{style}{link}\x1b[0m{after}\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// Opens the page that a link is for, and moves to its heading.
void Follow(string name)
{
    if (pages[page].FirstOrDefault(paragraph => paragraph.Link == name) is not { } paragraph)
        return;
    page = paragraph.Opens;
    focus = 0;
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

// A link, with the text before and after it and the page that it opens.
record Paragraph(string Before, string Link, string After, string Opens);
