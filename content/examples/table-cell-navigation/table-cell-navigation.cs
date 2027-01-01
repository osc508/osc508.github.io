#:package Osc508@0.5.1

using Osc508;

string[] columns = ["Name", "Email", "City", "Orders"];
int[] widths = [11, 18, 8, 6];
string[][] customers =
[
    ["Ada Berg", "ada@example.com", "Oslo", "12"],
    ["Kim Lee", "kim@example.com", "Seoul", "3"],
    ["Noor Khan", "noor@example.com", "Lahore", "27"],
    ["Sam Cole", "sam@example.com", "Leeds", "8"],
    ["Tove Lind", "tove@example.com", "Umea", "1"],
];

var row = 0; // the current cell, without counting the headers
var col = 0;

var client = new Client("customers", Console.Out.Write) { OnAction = Act };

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
                Move(row - 1, col);
                break;
            case ConsoleKey.DownArrow:
                Move(row + 1, col);
                break;
            case ConsoleKey.RightArrow:
                Move(row, col + 1);
                break;
            case ConsoleKey.LeftArrow:
                Move(row, col - 1);
                break;
            case ConsoleKey.Home:
                Move(row, 0);
                break;
            case ConsoleKey.End:
                Move(row, columns.Length - 1);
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

string KeyOf(int r, int c) => $"{customers[r][0]} {columns[c]}";

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var headers = columns.Select((column, c) =>
        new Element(Role.ColumnHeader, column) { Label = column, Row = 0, Col = c });
    var rows = customers.Select((customer, r) => new Element(Role.Row, customer[0])
    {
        Row = r + 1, // the headers are row 0
        Children =
        [
            .. customer.Select((text, c) => new Element(c == 0 ? Role.RowHeader : Role.GridCell, KeyOf(r, c))
            {
                Label = text,
                Selected = (r, c) == (row, col),
                Row = r + 1,
                Col = c,
                Actions = [ActionName.Click],
                Bounds = new Bounds(2 + widths[..c].Sum(), r + 2, widths[c], 1),
            }),
        ],
    });
    var grid = new Element(Role.Grid, "customers")
    {
        Label = "Customers",
        Rows = customers.Length + 1, // with the headers
        Cols = columns.Length,
        Children = [new Element(Role.Row, "headers") { Row = 0, Children = [.. headers] }, .. rows],
    };
    return new Tree(new Element(Role.Group, "root") { Label = "Database viewer", Children = [grid] })
    {
        Focus = KeyOf(row, col),
    };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J┌─ Customers ─────────────────────────────────┐\r\n");
    Line(columns);
    for (var r = 0; r < customers.Length; r++)
        Line(customers[r], r == row ? col : -1);
    Console.Write("└─────────────────────────────────────────────┘\r\n");
    if (client.Wanted)
        client.Publish(Describe());
}

void Line(string[] cells, int current = -1)
{
    var texts = cells.Select((text, c) =>
        c == current ? $"\x1b[7m{text.PadRight(widths[c])}\x1b[0m" : text.PadRight(widths[c]));
    Console.Write($"│ {string.Concat(texts)} │\r\n");
}

void Move(int toRow, int toCol)
{
    row = Math.Clamp(toRow, 0, customers.Length - 1);
    col = Math.Clamp(toCol, 0, columns.Length - 1);
}

void Act(ActionRequest action)
{
    for (var r = 0; r < customers.Length; r++)
        for (var c = 0; c < columns.Length; c++)
            if (KeyOf(r, c) == action.Key)
                Move(r, c);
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
