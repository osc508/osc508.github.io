import os
import select
import sys
import termios
import tty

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


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("assistant", write)

terminal = termios.tcgetattr(0)
tty.setraw(0)
write("\x1b[?1049h")  # the alternate screen
client.start()
try:
    while True:
        draw()
        if not select.select([0], [], [], GAP if status == "Working" else None)[0]:
            tick()
            continue
        data = read()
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
    termios.tcsetattr(0, termios.TCSADRAIN, terminal)
