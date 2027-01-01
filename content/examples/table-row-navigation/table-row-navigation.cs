#:package Osc508@0.5.1

using Osc508;

string[] columns = ["Name", "PID", "CPU", "Memory"];
string[][] processes =
[
    ["node", "4812", "38.2%", "512 MB"],
    ["postgres", "917", "12.5%", "264 MB"],
    ["redis-server", "933", "4.1%", "38 MB"],
    ["nginx", "1204", "2.7%", "19 MB"],
    ["python3", "5530", "1.9%", "141 MB"],
    ["sshd", "702", "0.3%", "8 MB"],
    ["cron", "688", "0.1%", "3 MB"],
    ["bash", "5127", "0.0%", "6 MB"],
];
const int Rows = 5; // how many processes fit on the screen

var current = 0;
var top = 0; // the first process on the screen

var client = new Client("processes", Console.Out.Write) { OnAction = Act };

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
                Move(processes.Length - 1);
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
    var headers = columns.Select((column, col) =>
        new Element(Role.ColumnHeader, column) { Label = column, Row = 0, Col = col });
    var rows = new List<Element> { new(Role.Row, "headers") { Row = 0, Children = [.. headers] } };
    for (var i = top; i < top + Rows; i++) // only the processes on the screen
    {
        var (name, pid, cpu, memory) = (processes[i][0], processes[i][1], processes[i][2], processes[i][3]);
        var cells = processes[i].Select((text, col) =>
            new Element(col == 0 ? Role.RowHeader : Role.GridCell, $"{pid} {columns[col]}")
            {
                Label = text,
                Row = i + 1,
                Col = col,
            });
        rows.Add(new Element(Role.Row, pid)
        {
            Label = name,
            Description = $"PID {pid}, CPU {cpu}, memory {memory}",
            Selected = i == current,
            Pos = i + 1,
            Size = processes.Length,
            Row = i + 1,
            Actions = [ActionName.Click],
            Bounds = new Bounds(0, i - top + 2, 42, 1),
            Children = [.. cells],
        });
    }
    var grid = new Element(Role.Grid, "processes")
    {
        Label = "Processes",
        Rows = processes.Length + 1, // with the headers
        Cols = columns.Length,
        Children = rows,
    };
    return new Tree(new Element(Role.Group, "root") { Label = "Process viewer", Children = [grid] })
    {
        Focus = processes[current][1],
    };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J┌─ Processes ────────────────────────────┐\r\n");
    Line(" ", columns);
    for (var i = top; i < top + Rows; i++)
        Line(i == current ? ">" : " ", processes[i]);
    Console.Write("└────────────────────────────────────────┘\r\n");
    if (client.Wanted)
        client.Publish(Describe());
}

void Line(string marker, string[] cells) =>
    Console.Write($"│ {marker} {cells[0],-14}{cells[1],6}{cells[2],7}{cells[3],8}  │\r\n");

void Move(int to)
{
    current = Math.Clamp(to, 0, processes.Length - 1);
    top = Math.Max(current - Rows + 1, Math.Min(top, current)); // scrolls it into view
}

void Act(ActionRequest action) => Move(Array.FindIndex(processes, process => process[1] == action.Key));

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
