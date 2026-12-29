import queue
import sys
import threading

from osc508 import Bounds, Client, Element, Selection, Tree

REPLY = """\
The test fails because the session expires too soon. It
lasts for 30 minutes, and the test moves the clock ahead
by an hour. I made the session last for two hours."""
GAP = 0.1  # seconds between two pieces of the reply

text = ""  # what the user is typing
question = ""  # what they sent
length = 0  # how much of the reply has arrived
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    conversation = []
    if question:
        conversation.append(
            Element(
                "text",
                key="question",
                label=question,
                bounds=Bounds(2, 0, len(question), 1),
            )
        )
    if length:
        conversation.append(
            Element(
                "text",
                key="reply",
                label=REPLY[:length].replace("\n", " "),
                bounds=Bounds(0, 2, 56, 3),
            )
        )
    children = [
        # It isn't live, because the reply changes all the time.
        Element("log", key="log", label="Conversation", children=conversation),
        Element("status", key="status", value=status),
        Element(
            "textbox",
            key="message",
            label="Message",
            value=text,
            selection=Selection(len(text), len(text)),
            bounds=Bounds(2, 8, 54, 1),
        ),
    ]
    return Tree(
        Element("group", key="root", label="Assistant", children=children),
        focus="message",
    )


def draw():
    write("\x1b[H\x1b[J")
    if question:
        write(f"> {question}")
    reply = REPLY[:length].replace("\n", "\r\n")
    write(f"\x1b[3H{reply}\x1b[7H{status}\x1b[9H> {text}")
    if client.wanted:
        client.publish(describe())


def press(key):
    global text
    if key == "\r":  # Enter
        send()
    elif key == "\x7f":  # Backspace
        text = text[:-1]
    elif " " <= key <= "~" and len(text) < 50:
        text += key


def send():
    global text, question, length, status
    if text and status != "Working":
        question, text = text, ""
        length = 0
        status = "Working"


# Runs when a piece of the reply arrives.
def tick():
    global length, status
    length = min(length + 6, len(REPLY))
    if length == len(REPLY):
        status = "Reply finished"


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


# Reads the keyboard in the background, so that the program can also wait for
# something else. It ends with Ctrl+C, and then the client reads what's left.
def read_input():
    data = ""
    while "\x03" not in data:
        data = read()
        inputs.put(data)


def read():
    return sys.stdin.buffer.raw.read(4096).decode(errors="replace")


# Passes on each key as soon as it's pressed. Returns a function that undoes it.
def raw_mode():
    if sys.platform != "win32":
        import termios
        import tty

        before = termios.tcgetattr(0)
        tty.setraw(0)
        return lambda: termios.tcsetattr(0, termios.TCSADRAIN, before)

    # Windows also has to be told to use escape codes, in the input and the output.
    import ctypes

    kernel32 = ctypes.windll.kernel32
    before = []
    for stream, mode in ((-10, 0x200), (-11, 0x5)):
        handle, old = kernel32.GetStdHandle(stream), ctypes.c_ulong()
        kernel32.GetConsoleMode(handle, ctypes.byref(old))
        kernel32.SetConsoleMode(handle, mode)
        before.append((handle, old))
    return lambda: [kernel32.SetConsoleMode(*console) for console in before]


client = Client("assistant", write)

restore = raw_mode()
write("\x1b[?1049h")  # the alternate screen
client.start()
inputs = queue.Queue()
threading.Thread(target=read_input, daemon=True).start()
try:
    while True:
        draw()
        try:
            data = inputs.get(timeout=GAP if status == "Working" else None)
        except queue.Empty:
            tick()
            continue
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if not data.startswith("\x1b"):  # not an arrow key
            for key in data:
                press(key)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?1049l")
    restore()
