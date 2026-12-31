#:package Osc508@0.4.0

using Osc508;

// Each part of the document: the row that it starts on, its role and its text.
(int Row, Role Role, string Text)[] blocks =
[
    (0, Role.Heading, "Notes"),
    (2, Role.Paragraph, "Notes keeps your ideas in one place, and\nsyncs them between your devices."),
    (5, Role.Heading, "Install"),
    (7, Role.Code, "make install\nnotes login"),
    (10, Role.Note, "Your old notes aren't changed."),
    (12, Role.Heading, "Syncing"),
    (14, Role.Paragraph, "Notes sync every hour, and you can work\noffline in between."),
    (17, Role.Image, "A laptop and a phone, both connected to a server"),
];
const string drawing = "[Laptop] <--> [Server] <--> [Phone]";
const int height = 12; // how many rows fit on the screen

var current = 0;
var top = 0; // the first block on the screen

var client = new Client("reader", Console.Out.Write) { OnAction = Act };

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
        if (key.Key is ConsoleKey.UpArrow)
            Move(current - 1);
        else if (key.Key is ConsoleKey.DownArrow)
            Move(current + 1);
        else if (key.Key is ConsoleKey.PageUp)
            PageUp();
        else if (key.Key is ConsoleKey.PageDown)
            PageDown();
        else if (key.Key is ConsoleKey.Home)
            Move(0);
        else if (key.Key is ConsoleKey.End)
            Move(blocks.Length - 1);
        else if (key.KeyChar == 'h')
            MoveToHeading(1);
        else if (key.KeyChar == 'H')
            MoveToHeading(-1);
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// How many rows a block takes up.
int Rows(int i) => blocks[i].Text.Split('\n').Length;

// The row after a block.
int End(int i) => blocks[i].Row + Rows(i);

// The last block that fits on the screen.
int Last() => Enumerable.Range(0, blocks.Length).Last(i => End(i) - blocks[top].Row <= height);

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var first = blocks[top].Row;
    var children = new List<Element>();
    for (var i = top; i <= Last(); i++)
    {
        var (row, role, text) = blocks[i];
        var element = new Element(role, $"row {row}") { Bounds = new Bounds(0, row - first, 50, Rows(i)) };
        if (role == Role.Code)
            element.Value = text; // code keeps its line breaks
        else
            element.Label = text.Replace('\n', ' '); // they're only there to fit the screen
        if (role == Role.Heading)
            element.Level = row == 0 ? 1 : 2;
        children.Add(element);
    }
    var document = new Element(Role.Document, "document")
    {
        Label = "README.md",
        Description = $"Lines {first + 1} to {End(Last())} of {End(blocks.Length - 1)}",
        Actions = [ActionName.ScrollUp, ActionName.ScrollDown],
        Bounds = new Bounds(0, 0, 50, height),
        Children = children,
    };
    return new Tree(document) { Focus = $"row {blocks[current].Row}" };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = top; i <= Last(); i++)
    {
        var (_, role, text) = blocks[i];
        var marker = i == current ? ">" : " ";
        var style = role == Role.Heading ? "\x1b[1m" : role == Role.Code ? "\x1b[36m" : role == Role.Note ? "Note: " : "";
        foreach (var line in (role == Role.Image ? drawing : text).Split('\n'))
            Console.Write($"{marker} {style}{line}\x1b[0m\r\n");
        Console.Write("\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// Moves to a block, and scrolls until all of it is on the screen.
void Move(int to)
{
    current = Math.Clamp(to, 0, blocks.Length - 1);
    top = Math.Min(top, current);
    while (Last() < current)
        top++;
}

// Moves to the next or the previous heading, if there is one.
void MoveToHeading(int step)
{
    for (var i = current + step; i >= 0 && i < blocks.Length; i += step)
    {
        if (blocks[i].Role == Role.Heading)
        {
            Move(i);
            return;
        }
    }
}

void PageDown()
{
    var next = Last() + 1;
    if (next < blocks.Length)
        top = next;
    Move(next);
}

void PageUp()
{
    var before = Math.Max(top - 1, 0);
    top = 0;
    while (Last() < before)
        top++;
    current = top;
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.ScrollDown)
        PageDown();
    else
        PageUp();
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
