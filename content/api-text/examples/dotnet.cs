using System.Diagnostics;
using Osc508;

interface IApp
{
    void Redraw();
    void Act(ActionRequest action);
    void HandleKeys(string input);
    Tree Tree();
    void Run(Action<string> onInput, Action afterDraw);
}

static class Examples
{
    static void Publish(Client client, Action draw, Action<TreeError> log)
    {
        // #publish
        draw();

        if (client.Wanted)
        {
            var files = new Element(Role.Listbox, key: "files")
            {
                Label = "Files",
                Children =
                [
                    new Element(Role.Option, key: "file:Program.cs") { Label = "Program.cs, modified", Selected = true },
                ],
            };
            if (client.Publish(new Tree(files) { Focus = "file:Program.cs" }) is { } error)
                log(error);
        }
        // #end
    }

    static void Suspend(Client client, string editor, string path)
    {
        // #suspend
        client.Suspend();
        Process.Start(editor, [path]).WaitForExit();
        client.Resume();
        // #end
    }

    static void Whole(IApp app, Action<TreeError> log)
    {
        // #type.client
        var client = new Client("myapp", Console.Write);
        client.OnDemand = app.Redraw;
        client.OnAction = app.Act;
        client.Start();

        void OnInput(string input)
        {
            if (!client.Feed(input))
                app.HandleKeys(input);
        }

        void AfterDraw()
        {
            if (client.Wanted && client.Publish(app.Tree()) is { } error)
                log(error);
        }

        app.Run(OnInput, AfterDraw);
        client.Close();
        // #end
    }

    static Client New(IApp app)
    {
        // #new
        var client = new Client("myapp", Console.Write);
        client.OnDemand = app.Redraw;
        client.OnAction = app.Act;
        client.Start();
        // #end
        return client;
    }

    static void Start(Client client)
    {
        // #start
        Console.TreatControlCAsInput = true;
        client.Start();
        // #end
    }

    static void Feed(Client client, Func<string> readInput, Action<string> handleKeys)
    {
        // #feed
        var input = readInput();
        if (!client.Feed(input))
            handleKeys(input);
        // #end
    }

    static void Wanted(Client client, Func<Tree> tree, Action<TreeError> log)
    {
        // #wanted
        if (client.Wanted && client.Publish(tree()) is { } error)
            log(error);
        // #end
    }

    static void Clear(Client client, Action drawChart)
    {
        // #clear
        drawChart();
        client.Clear();
        // #end
    }

    static void Announce(Client client, Action copySelection)
    {
        // #announce
        copySelection();
        client.Announce("Copied to clipboard");
        // #end
    }

    static void Resume(Client client, Action openEditor, Action draw)
    {
        // #resume
        client.Suspend();
        openEditor();
        client.Resume();
        draw();
        // #end
    }

    static void Close(Client client, Action restoreTerminal)
    {
        // #close
        client.Close();
        restoreTerminal();
        // #end
    }

    static void Drained(Client client)
    {
        // #drained
        client.Close(TimeSpan.Zero);
        var waited = Stopwatch.StartNew();
        while (!client.Drained && waited.Elapsed < TimeSpan.FromSeconds(1))
        {
            if (Console.KeyAvailable)
                client.Feed(Console.ReadKey(intercept: true).KeyChar.ToString());
            else
                Thread.Sleep(10);
        }
        // #end
    }

    static Element Element()
    {
        // #type.element
        var file = new Element(Role.Option, key: "file:Program.cs")
        {
            Label = "Program.cs, modified",
            Selected = true,
            Pos = 212,
            Size = 5000,
            Actions = [ActionName.Focus, ActionName.Click],
            Bounds = new Bounds(Col: 0, Row: 4, Cols: 80, Rows: 1),
        };
        // #end
        return file;
    }

    static Tree ConnectList(Element field, Element list, string selected, bool pressedArrow)
    {
        // #connect-list
        var focus = field.ConnectList(list, selected, atItem: pressedArrow);
        var tree = new Tree(new Element(Role.Group) { Children = [field, list] }) { Focus = focus };
        // #end
        return tree;
    }

    static void Split(Client client, string answer)
    {
        // #split-text
        foreach (var part in LabelText.Split(answer)) client.Announce(part);
        // #end
    }

    static Element Caret(string text, int cursor)
    {
        // #caret
        var field = new Element(Role.Textbox, key: "search")
        {
            Label = "Search",
            Value = text,
            Selection = Selection.Caret(text, cursor),
        };
        // #end
        return field;
    }
}
