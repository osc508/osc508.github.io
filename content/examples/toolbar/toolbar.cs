#:package Osc508@0.4.1

using Osc508;

string[] buttons = ["Done", "Move up", "Move down"];

List<string> tasks = ["Water the plants", "Call Sam", "Book a train"];
HashSet<string> done = ["Call Sam"];
var task = 0; // the current one in the list
var button = 0; // the one in the toolbar that Tab goes to
var inToolbar = false;

var client = new Client("tasks", Console.Out.Write);
client.OnAction = OnAction;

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
        OnKey(key.Key);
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
    var toolbar = new List<Element>();
    var col = 0;
    foreach (var label in buttons)
    {
        var width = label.Length + 4;
        toolbar.Add(new Element(Role.Button, label)
        {
            Label = label,
            Pressed = label == "Done" ? done.Contains(tasks[task]) : null,
            Disabled = !IsEnabled(label),
            Actions = IsEnabled(label) ? [ActionName.Click] : [],
            Bounds = new Bounds(col, 0, width, 1),
        });
        col += width + 1;
    }
    var options = tasks.Select((label, i) => new Element(Role.Option, label)
    {
        Label = label,
        Selected = i == task,
        Checked = done.Contains(label),
        Pos = i + 1,
        Size = tasks.Count,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, i + 2, label.Length + 6, 1),
    });
    var root = new Element(Role.Group, "root")
    {
        Label = "To do",
        Children =
        [
            new Element(Role.Toolbar, "toolbar") { Label = "Task", Children = toolbar },
            new Element(Role.Listbox, "tasks") { Label = "Tasks", Children = [.. options] },
        ],
    };
    return new Tree(root) { Focus = inToolbar ? buttons[button] : tasks[task] };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    for (var i = 0; i < buttons.Length; i++)
    {
        var colour = IsEnabled(buttons[i]) ? "" : "\x1b[2m";
        var highlight = inToolbar && i == button ? "\x1b[7m" : "";
        var mark = buttons[i] == "Done" && done.Contains(tasks[task]) ? "*" : " ";
        Console.Write($"{colour}{highlight}[{mark}{buttons[i]}{mark}]\x1b[0m ");
    }
    Console.Write("\r\n\r\n");
    for (var i = 0; i < tasks.Count; i++)
    {
        var highlight = !inToolbar && i == task ? "\x1b[7m" : "";
        var marker = i == task ? ">" : " ";
        var mark = done.Contains(tasks[i]) ? "x" : " ";
        Console.Write($"{highlight}{marker} [{mark}] {tasks[i]}\x1b[0m\r\n");
    }
    if (client.Wanted)
        client.Publish(Describe());
}

// The first task can't move up, and the last one can't move down.
bool IsEnabled(string label) => label switch
{
    "Move up" => task > 0,
    "Move down" => task < tasks.Count - 1,
    _ => true,
};

void Press(string label)
{
    if (!IsEnabled(label))
        return;
    var name = tasks[task];
    if (label == "Done")
    {
        if (!done.Remove(name))
            done.Add(name);
        return;
    }
    tasks.RemoveAt(task);
    task += label == "Move up" ? -1 : 1;
    tasks.Insert(task, name);
    // The focus is still on the button, so nothing else says where the task went.
    client.Announce($"{name}, {task + 1} of {tasks.Count}");
}

void OnKey(ConsoleKey key)
{
    switch (key, inToolbar)
    {
        case (ConsoleKey.Tab, _): // and Shift+Tab
            inToolbar = !inToolbar;
            break;
        case (ConsoleKey.Spacebar or ConsoleKey.Enter, true):
            Press(buttons[button]);
            break;
        case (ConsoleKey.LeftArrow, true):
            button = Math.Max(button - 1, 0);
            break;
        case (ConsoleKey.RightArrow, true):
            button = Math.Min(button + 1, buttons.Length - 1);
            break;
        case (ConsoleKey.Home, true):
            button = 0;
            break;
        case (ConsoleKey.End, true):
            button = buttons.Length - 1;
            break;
        case (ConsoleKey.UpArrow, false):
            task = Math.Max(task - 1, 0);
            break;
        case (ConsoleKey.DownArrow, false):
            task = Math.Min(task + 1, tasks.Count - 1);
            break;
    }
}

void OnAction(ActionRequest action)
{
    if (tasks.Contains(action.Key))
    {
        task = tasks.IndexOf(action.Key);
        inToolbar = false;
    }
    else
    {
        Press(action.Key);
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
