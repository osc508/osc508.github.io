#:package Osc508@0.5.1

using Osc508;

// The start of The Raven, by Edgar Allan Poe
string[] poem =
[
    "Once upon a midnight dreary, while I pondered, weak and weary,",
    "Over many a quaint and curious volume of forgotten lore—",
    "While I nodded, nearly napping, suddenly there came a tapping,",
    "As of some one gently rapping, rapping at my chamber door.",
    "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
    "Only this and nothing more.”",
    "Ah, distinctly I remember it was in the bleak December;",
    "And each separate dying ember wrought its ghost upon the floor.",
    "Eagerly I wished the morrow;—vainly I had sought to borrow",
    "From my books surcease of sorrow—sorrow for the lost Lenore—",
    "For the rare and radiant maiden whom the angels name Lenore—",
    "Nameless here for evermore.",
    "And the silken, sad, uncertain rustling of each purple curtain",
    "Thrilled me—filled me with fantastic terrors never felt before;",
    "So that now, to still the beating of my heart, I stood repeating",
    "“’Tis some visitor entreating entrance at my chamber door—",
    "Some late visitor entreating entrance at my chamber door;—",
    "This it is and nothing more.”",
    "Presently my soul grew stronger; hesitating then no longer,",
    "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
    "But the fact is I was napping, and so gently you came rapping,",
    "And so faintly you came tapping, tapping at my chamber door,",
    "That I scarce was sure I heard you”—here I opened wide the door;—",
    "Darkness there and nothing more.",
];
const int rows = 8; // how many lines fit on the screen
const int width = 66;
var last = poem.Length - rows; // the furthest that it scrolls

var top = 0; // the first line on the screen
var current = 0; // the line that the user is on

var client = new Client("raven", Console.Out.Write) { OnAction = Act };

Console.OutputEncoding = System.Text.Encoding.UTF8; // for the quotes and dashes on Windows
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
        Press(key.Key);
    }
}
finally
{
    client.Close(TimeSpan.Zero);
    while (!client.Drained)
        Read();
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// Describes the whole poem to screen readers, with the lines that are out of view.
Tree Describe()
{
    var lines = poem.Select((line, i) =>
        new Element(Role.Text, $"line {i + 1}")
        {
            Label = line,
            Actions = [ActionName.ScrollIntoView],
            // Only a line that's on the screen has a place there.
            Bounds = i >= top && i < top + rows ? new Bounds(0, i - top, width, 1) : null,
        });
    var root = new Element(Role.Region, "root")
    {
        Label = "The Raven",
        Description = $"Lines {top + 1} to {top + rows} of {poem.Length}",
        Actions = [ActionName.ScrollUp, ActionName.ScrollDown],
        Bounds = new Bounds(0, 0, width, rows),
        Children = [.. lines],
    };
    return new Tree(root) { Focus = $"line {current + 1}" };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = top; i < top + rows; i++)
        Console.Write($"{(i == current ? "\x1b[7m" : "")}{poem[i]}\x1b[0m\r\n");
    if (client.Wanted)
        client.Publish(Describe());
}

// Scrolls as little as it takes to show a line.
void Show(int line) => top = Math.Max(line - rows + 1, Math.Min(top, line));

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
void Move(int lines)
{
    current = Math.Clamp(current + lines, 0, poem.Length - 1);
    Show(current);
}

// Scrolls this many lines, and keeps the focus on the screen.
void Scroll(int lines)
{
    top = Math.Clamp(top + lines, 0, last);
    current = Math.Clamp(current, top, top + rows - 1);
}

void Press(ConsoleKey key)
{
    Move(key switch
    {
        ConsoleKey.UpArrow => -1,
        ConsoleKey.DownArrow => 1,
        ConsoleKey.PageUp => -rows,
        ConsoleKey.PageDown => rows,
        ConsoleKey.Home => -poem.Length,
        ConsoleKey.End => poem.Length,
        _ => 0,
    });
}

void Act(ActionRequest action)
{
    // A screen reader has got to this line. The focus stays where it is.
    if (action.Name == ActionName.ScrollIntoView)
        Show(int.Parse(action.Key["line ".Length..]) - 1);
    else
        Scroll(action.Name == ActionName.ScrollUp ? -rows : rows);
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
