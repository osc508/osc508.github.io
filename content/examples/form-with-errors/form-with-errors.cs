#:package Osc508@0.4.0

using Osc508;

const int Left = 22; // where the fields start
const int Width = 30; // of a field

var server = new Field("server", 0, "Enter a server");
var password = new Field("password", 2, "Enter a password");
var proxy = new Field("proxy", 4, "Enter a proxy server");
Field[] fields = [server, password, proxy];

var focus = "server";
var caret = 0; // in the field with the focus
var useProxy = false;
var status = "";

var client = new Client("connect", Console.Out.Write) { OnAction = Act };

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
Tree Describe()
{
    var serverField = TextField(server);
    serverField.Label = "Server";
    serverField.Required = true;

    var passwordField = TextField(password);
    passwordField.Label = "Password";
    passwordField.Required = true;
    passwordField.Secret = true;

    var checkbox = new Element(Role.Checkbox, "use-proxy")
    {
        Label = "Proxy server",
        Checked = useProxy,
        Actions = [ActionName.Click],
        Bounds = new Bounds(0, proxy.Row, 16, 1),
    };
    var proxyField = TextField(proxy);
    proxyField.LabelledBy = ["use-proxy"];
    proxyField.Disabled = !useProxy;

    var button = new Element(Role.Button, "connect")
    {
        Label = "Connect",
        Actions = [ActionName.Click],
        Bounds = new Bounds(Left, 6, 11, 1),
    };
    var result = new Element(Role.Status, "status") { Value = status };
    var root = new Element(Role.Group, "root")
    {
        Label = "New connection",
        Children = [serverField, passwordField, checkbox, proxyField, button, result],
    };
    return new Tree(root) { Focus = focus };
}

Element TextField(Field field)
{
    var element = new Element(Role.Textbox, field.Key)
    {
        Invalid = field.Invalid,
        Description = field.Invalid ? field.Error : null,
        Actions = Enabled(field.Key) ? [ActionName.Focus] : [],
        Bounds = new Bounds(Left, field.Row, Width, 1),
    };
    if (field == password)
        return element; // a password never leaves the program
    element.Value = field.Value;
    element.Selection = field.Key == focus ? new Selection(caret, caret) : null;
    return element;
}

void Draw()
{
    Console.Write("\x1b[?25l\x1b[H\x1b[J");
    DrawAt(0, server.Row, "Server (required):");
    DrawAt(0, password.Row, "Password (required):");
    var box = useProxy ? "[x] Proxy server" : "[ ] Proxy server";
    DrawAt(0, proxy.Row, $"{(focus == "use-proxy" ? "\x1b[7m" : "")}{box}\x1b[0m");
    foreach (var field in fields)
    {
        var text = field == password ? new string('*', field.Value.Length) : field.Value;
        var style = Enabled(field.Key) ? "\x1b[4m" : "\x1b[2;4m";
        DrawAt(Left, field.Row, $"{style}{text,-Width}\x1b[0m");
        if (field.Invalid)
            DrawAt(Left, field.Row + 1, field.Error);
    }
    DrawAt(Left, 6, $"{(focus == "connect" ? "\x1b[7m" : "")}[ Connect ]\x1b[0m");
    DrawAt(Left, 8, status);
    if (Focused() is { } focused)
        DrawAt(Left + caret, focused.Row, "\x1b[?25h"); // shows the cursor
    if (client.Wanted)
        client.Publish(Describe());
}

void DrawAt(int col, int row, string text) => Console.Write($"\x1b[{row + 1};{col + 1}H{text}");

bool Enabled(string key) => key != "proxy" || useProxy;

// The field with the focus, or null if it's on the check box or the button.
Field? Focused() => Array.Find(fields, field => field.Key == focus);

void MoveTo(string key)
{
    focus = key;
    caret = Focused()?.Value.Length ?? 0;
}

// Moves to the next or the previous control, and skips a disabled one.
void Move(int step)
{
    string[] keys = ["server", "password", "use-proxy", "proxy", "connect"];
    keys = Array.FindAll(keys, Enabled);
    MoveTo(keys[(Array.IndexOf(keys, focus) + step + keys.Length) % keys.Length]);
}

void Edit(Field field, string text, int newCaret)
{
    if (text.Length >= Width)
        return;
    field.Value = text;
    field.Invalid = false;
    caret = newCaret;
    status = "";
}

// Presses the check box or the button.
void Click(string key)
{
    if (key == "connect")
    {
        Connect();
        return;
    }
    useProxy = !useProxy;
    proxy.Invalid = false;
    status = "";
}

void Connect()
{
    foreach (var field in fields)
        field.Invalid = Enabled(field.Key) && field.Value == "";
    var invalid = Array.FindAll(fields, field => field.Invalid);
    if (invalid.Length > 0)
    {
        status = $"Not connected: {invalid.Length} to fix";
        MoveTo(invalid[0].Key);
        return;
    }
    // A real program would connect to the server.
    status = $"Connected to {server.Value}";
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Tab)
        Move(key.Modifiers.HasFlag(ConsoleModifiers.Shift) ? -1 : 1);
    else if (Focused() is not { } field)
    {
        if (key.Key is ConsoleKey.Spacebar or ConsoleKey.Enter)
            Click(focus);
    }
    else if (key.Key is ConsoleKey.Enter)
        Connect();
    else
        TypeIn(field, key);
}

// Handles a key in a field.
void TypeIn(Field field, ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.LeftArrow)
        caret = Math.Max(caret - 1, 0);
    else if (key.Key is ConsoleKey.RightArrow)
        caret = Math.Min(caret + 1, field.Value.Length);
    else if (key.Key is ConsoleKey.Backspace && caret > 0)
        Edit(field, field.Value.Remove(caret - 1, 1), caret - 1);
    else if (key.KeyChar is >= ' ' and <= '~')
        Edit(field, field.Value.Insert(caret, key.KeyChar.ToString()), caret + 1);
}

void Act(ActionRequest action)
{
    MoveTo(action.Key);
    if (action.Name == ActionName.Click)
        Click(action.Key);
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

class Field(string key, int row, string error)
{
    public string Key => key;
    public int Row => row;
    public string Error => error;
    public string Value = "";
    public bool Invalid;
}
