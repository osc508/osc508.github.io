import io.github.osc508.Bounds;
import io.github.osc508.Client;
import io.github.osc508.Element;
import io.github.osc508.Role;
import io.github.osc508.Selection;
import io.github.osc508.Tree;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

class Assistant {
    static final String REPLY =
            """
            The test fails because the session expires too soon. It
            lasts for 30 minutes, and the test moves the clock ahead
            by an hour. I made the session last for two hours.\
            """;
    static final long GAP = 100; // milliseconds between two pieces of the reply

    static String text = ""; // what the user is typing
    static String question = ""; // what they sent
    static int length = 0; // how much of the reply has arrived
    static String status = "";

    static final BlockingQueue<String> inputs = new LinkedBlockingQueue<>();
    static final Client client = new Client("assistant", Assistant::write);

    public static void main(String[] args) throws IOException, InterruptedException {
        stty("raw -echo");
        write("\u001b[?1049h"); // the alternate screen
        client.start();
        var reader = new Thread(Assistant::readInput);
        reader.setDaemon(true);
        reader.start();
        try {
            while (true) {
                draw();
                var data =
                        inputs.poll(
                                status.equals("Working") ? GAP : Long.MAX_VALUE,
                                TimeUnit.MILLISECONDS);
                if (data == null) {
                    tick();
                    continue;
                }
                if (client.feed(data)) continue; // a message from the terminal
                if (data.contains("\u0003")) break; // Ctrl+C
                if (data.startsWith("\u001b")) continue; // an arrow key
                for (var key : data.split("")) press(key);
            }
        } finally {
            client.close(Duration.ZERO);
            while (!client.drained()) client.feed(read());
            write("\u001b[?1049l");
            stty("sane");
        }
    }

    // Describes the screen to screen readers. Runs after every frame.
    static Tree describe() {
        var conversation = new ArrayList<Element>();
        if (!question.isEmpty()) {
            conversation.add(
                    new Element(Role.TEXT, "question")
                            .label(question)
                            .bounds(new Bounds(2, 0, question.length(), 1)));
        }
        if (length > 0) {
            conversation.add(
                    new Element(Role.TEXT, "reply")
                            .label(REPLY.substring(0, length).replace("\n", " "))
                            .bounds(new Bounds(0, 2, 56, 3)));
        }
        var root =
                new Element(Role.GROUP, "root")
                        .label("Assistant")
                        .children(
                                // It isn't live, because the reply changes all the time.
                                new Element(Role.LOG, "log")
                                        .label("Conversation")
                                        .children(conversation),
                                new Element(Role.STATUS, "status").value(status),
                                new Element(Role.TEXTBOX, "message")
                                        .label("Message")
                                        .value(text)
                                        .selection(new Selection(text.length(), text.length()))
                                        .bounds(new Bounds(2, 8, 54, 1)));
        return new Tree(root).focus("message");
    }

    static void draw() {
        write("\u001b[H\u001b[J");
        if (!question.isEmpty()) write("> " + question);
        var reply = REPLY.substring(0, length).replace("\n", "\r\n");
        write("\u001b[3H" + reply + "\u001b[7H" + status + "\u001b[9H> " + text);
        if (client.wanted()) client.publish(describe());
    }

    static void press(String key) {
        if (key.equals("\r")) { // Enter
            send();
        } else if (key.equals("\u007f")) { // Backspace
            text = text.substring(0, Math.max(text.length() - 1, 0));
        } else if (key.matches("[ -~]") && text.length() < 50) {
            text += key;
        }
    }

    static void send() {
        if (text.isEmpty() || status.equals("Working")) return;
        question = text;
        text = "";
        length = 0;
        status = "Working";
    }

    // Runs when a piece of the reply arrives.
    static void tick() {
        length = Math.min(length + 6, REPLY.length());
        if (length == REPLY.length()) status = "Reply finished";
    }

    static void write(String text) {
        System.out.print(text);
        System.out.flush();
    }

    // Reads the keyboard in the background, so that the program can also wait for something else.
    // It ends with Ctrl+C, and then the client reads what's left.
    static void readInput() {
        try {
            var data = "";
            while (!data.contains("\u0003")) {
                data = read();
                inputs.add(data);
            }
        } catch (IOException e) {
            inputs.add("\u0003"); // there's no more input, so the program ends
        }
    }

    static String read() throws IOException {
        var data = new byte[4096];
        return new String(data, 0, System.in.read(data), StandardCharsets.UTF_8);
    }

    // Changes the terminal's settings, so that each key arrives as soon as it's pressed. Java can't
    // do that itself, so this runs a command that Linux and macOS have.
    static void stty(String settings) throws IOException, InterruptedException {
        new ProcessBuilder(("stty " + settings).split(" ")).inheritIO().start().waitFor();
    }
}
