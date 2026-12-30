#:package Osc508@0.4.0

using Osc508;

const int Left = 9; // where the field starts
const int Width = 40; // of the field

var focus = "summary";
var value = "";
var caret = 0; // in the field
var status = "";

var client = new Client("commit", Console.Out.Write) { OnAction = Act };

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
    Console.Write("\x1b[?25h\x1b[?1049l");
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe() => new(new Element(Role.Group, "root")
{
    Label = "New commit",
    Children =
    [
        new Element(Role.Textbox, "summary")
        {
            Label = "Summary",
            Value = value,
            Selection = focus == "summary" ? new Selection(caret, caret) : null,
            Actions = [ActionName.Focus],
            Bounds = new Bounds(Left, 0, Width, 1),
        },
        new Element(Role.Button, "commit")
        {
            Label = "Commit",
            Actions = [ActionName.Click],
            Bounds = new Bounds(Left, 2, 10, 1),
        },
        new Element(Role.Status, "status") { Value = status },
    ],
})
{
    Focus = focus,
};

void Draw()
{
    Console.Write("\x1b[?25l\x1b[H\x1b[J");
    DrawAt(0, 0, "Summary:");
    DrawAt(Left, 0, $"\x1b[4m{value,-Width}\x1b[0m");
    DrawAt(Left, 2, $"{(focus == "commit" ? "\x1b[7m" : "")}[ Commit ]\x1b[0m");
    DrawAt(Left, 4, status);
    if (focus == "summary")
        DrawAt(Left + caret, 0, "\x1b[?25h"); // shows the cursor
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

void MoveTo(string key)
{
    focus = key;
    caret = value.Length;
}

void Edit(string text, int newCaret)
{
    if (text.Length >= Width)
        return;
    value = text;
    caret = newCaret;
    status = "";
}

void Commit()
{
    if (value == "")
    {
        status = "Enter a summary first";
        return;
    }
    // A real program would run Git.
    status = $"Committed: {value}";
    value = "";
    caret = 0;
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab) // with or without Shift
        MoveTo(focus == "commit" ? "summary" : "commit");
    else if (focus == "commit")
    {
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Commit();
    }
    else if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, value.Length);
    else if (key.Key is ConsoleKey.Enter)
        Commit();
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(value.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~')
        Edit(value.Insert(caret, key.KeyChar.ToString()), caret + 1);
}

void Act(ActionRequest action)
{
    if (action.Name == ActionName.Focus)
        MoveTo(action.Key);
    else
        Commit();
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
