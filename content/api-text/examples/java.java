import io.github.osc508.*;
import java.io.IOException;
import java.time.Duration;
import java.util.function.Consumer;
import java.util.function.Supplier;

interface App {
    void redraw();
    void act(ActionRequest action);
    void handleKeys(String input);
    Tree tree();
    void run(Consumer<String> onInput, Runnable afterDraw);
}

class Examples {
    static void write(String text) {
        System.out.print(text);
        System.out.flush();
    }

    static void publish(Client client, Runnable draw, Consumer<TreeError> log) {
        // #publish
        draw.run();

        if (client.wanted()) {
            Element files = new Element(Role.LISTBOX, "files")
                    .label("Files")
                    .children(
                            new Element(Role.OPTION, "file:Main.java")
                                    .label("Main.java, modified")
                                    .selected(true));
            TreeError error = client.publish(new Tree(files).focus("file:Main.java"));
            if (error != null) log.accept(error);
        }
        // #end
    }

    static void suspend(Client client, String editor, String path) throws IOException, InterruptedException {
        // #suspend
        client.suspend();
        new ProcessBuilder(editor, path).inheritIO().start().waitFor();
        client.resume();
        // #end
    }

    static void whole(App app, Consumer<TreeError> log) {
        // #type.client
        Client client = new Client("myapp", text -> {
            System.out.print(text);
            System.out.flush();
        });
        client.onDemand(app::redraw);
        client.onAction(app::act);
        client.start();

        Consumer<String> onInput = input -> {
            if (!client.feed(input)) app.handleKeys(input);
        };

        Runnable afterDraw = () -> {
            if (!client.wanted()) return;
            TreeError error = client.publish(app.tree());
            if (error != null) log.accept(error);
        };

        app.run(onInput, afterDraw);
        client.close();
        // #end
    }

    static Client create(App app) {
        // #new
        Client client = new Client("myapp", text -> {
            System.out.print(text);
            System.out.flush();
        });
        client.onDemand(app::redraw);
        client.onAction(app::act);
        client.start();
        // #end
        return client;
    }

    static void start(Client client, Runnable enterRawMode) {
        // #start
        enterRawMode.run();
        client.start();
        // #end
    }

    static void feed(Client client, Supplier<String> readInput, Consumer<String> handleKeys) {
        // #feed
        String input = readInput.get();
        if (!client.feed(input)) handleKeys.accept(input);
        // #end
    }

    static void wanted(Client client, Supplier<Tree> tree, Consumer<TreeError> log) {
        // #wanted
        if (client.wanted()) {
            TreeError error = client.publish(tree.get());
            if (error != null) log.accept(error);
        }
        // #end
    }

    static void clear(Client client, Runnable drawChart) {
        // #clear
        drawChart.run();
        client.clear();
        // #end
    }

    static void announce(Client client, Runnable copySelection) {
        // #announce
        copySelection.run();
        client.announce("Copied to clipboard");
        // #end
    }

    static void resume(Client client, Runnable openEditor, Runnable draw) {
        // #resume
        client.suspend();
        openEditor.run();
        client.resume();
        draw.run();
        // #end
    }

    static void close(Client client, Runnable restoreTerminal) {
        // #close
        client.close();
        restoreTerminal.run();
        // #end
    }

    static void drained(Client client) throws IOException, InterruptedException {
        // #drained
        client.close(Duration.ZERO);
        byte[] buffer = new byte[4096];
        long end = System.nanoTime() + Duration.ofSeconds(1).toNanos();
        while (!client.drained() && System.nanoTime() < end) {
            if (System.in.available() > 0) client.feed(buffer, 0, System.in.read(buffer));
            else Thread.sleep(10);
        }
        // #end
    }

    static Element element() {
        // #type.element
        Element file = new Element(Role.OPTION, "file:Main.java")
                .label("Main.java, modified")
                .selected(true)
                .pos(212)
                .size(5000)
                .actions(ActionName.FOCUS, ActionName.CLICK)
                .bounds(new Bounds(0, 4, 80, 1)); // column, row, columns, rows
        // #end
        return file;
    }

    static Tree connectList(Element field, Element list, String selected, boolean pressedArrow) {
        // #connect-list
        String focus = field.connectList(list, selected, pressedArrow);
        Tree tree = new Tree(new Element(Role.GROUP).children(field, list)).focus(focus);
        // #end
        return tree;
    }

    static void split(Client client, String answer) {
        // #split-text
        for (String part : LabelText.split(answer)) client.announce(part);
        // #end
    }

    static Element caret(String text, int cursor) {
        // #caret
        Element field = new Element(Role.TEXTBOX, "search")
                .label("Search")
                .value(text)
                .selection(Selection.caret(text, cursor));
        // #end
        return field;
    }
}
