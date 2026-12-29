#:package Osc508@0.4.0

using Osc508;

const string Reply = """
    The test fails because the session expires too soon. It
    lasts for 30 minutes, and the test moves the clock ahead
    by an hour. I made the session last for two hours.
    """;
var gap = TimeSpan.FromSeconds(0.1); // between two pieces of the reply

var text = ""; // what the user is typing
var question = ""; // what they sent
var length = 0; // how much of the reply has arrived
var status = "";
var next = DateTime.MaxValue; // when the next piece arrives

var client = new Client("assistant", Console.Out.Write);

Console.TreatControlCAsInput = true;
Console.Write("\x1b[?1049h"); // the alternate screen
client.Start();
try
{
    while (true)
    {
        Draw();
        while (!Console.KeyAvailable && DateTime.UtcNow < next)
            Thread.Sleep(10);
        if (!Console.KeyAvailable)
        {
            Tick();
            continue;
        }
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
    Console.Write("\x1b[?1049l");
}

// Describes the screen to screen readers. Runs after every frame.
Tree Describe()
{
    var conversation = new List<Element>();
    if (question != "")
        conversation.Add(new Element(Role.Text, "question")
        {
            Label = question,
            Bounds = new Bounds(2, 0, question.Length, 1),
        });
    if (length > 0)
        conversation.Add(new Element(Role.Text, "reply")
        {
            Label = Reply[..length].Replace("\n", " "),
            Bounds = new Bounds(0, 2, 56, 3),
        });
    var root = new Element(Role.Group, "root")
    {
        Label = "Assistant",
        Children =
        [
            // It isn't live, because the reply changes all the time.
            new Element(Role.Log, "log") { Label = "Conversation", Children = conversation },
            new Element(Role.Status, "status") { Value = status },
            new Element(Role.Textbox, "message")
            {
                Label = "Message",
                Value = text,
                Selection = new Selection(text.Length, text.Length),
                Bounds = new Bounds(2, 8, 54, 1),
            },
        ],
    };
    return new Tree(root) { Focus = "message" };
}

void Draw()
{
    Console.Write("\x1b[H\x1b[J");
    if (question != "")
        Console.Write($"> {question}");
    var reply = Reply[..length].Replace("\n", "\r\n");
    Console.Write($"\x1b[3H{reply}\x1b[7H{status}\x1b[9H> {text}");
    if (client.Wanted)
        client.Publish(Describe());
}

void Press(ConsoleKeyInfo key)
{
    if (key.Key is ConsoleKey.Enter)
        Send();
    else if (key.Key is ConsoleKey.Backspace)
        text = text.Length > 0 ? text[..^1] : "";
    else if (key.KeyChar is >= ' ' and <= '~' && text.Length < 50)
        text += key.KeyChar;
}

void Send()
{
    if (text == "" || status == "Working")
        return;
    (question, text) = (text, "");
    length = 0;
    status = "Working";
    next = DateTime.UtcNow + gap;
}

// Runs when a piece of the reply arrives.
void Tick()
{
    length = Math.Min(length + 6, Reply.Length);
    next = DateTime.UtcNow + gap;
    if (length == Reply.Length)
    {
        status = "Reply finished";
        next = DateTime.MaxValue;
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
