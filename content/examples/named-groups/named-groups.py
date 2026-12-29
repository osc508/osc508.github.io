import os
import sys
import termios
import tty

from osc508 import Bounds, Client, Element, Tree

CONTAINERS = ["Website", "Backend"]
KEYS = ["website stop", "website pause", "backend stop", "backend pause"]

is_halted = [False] * 4  # whether each button's container is stopped, or paused
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    groups = [
        Element(
            "group",
            key=container,
            label=container,  # the panel's title, without its border
            children=[button(i * 2), button(i * 2 + 1)],
            bounds=Bounds(0, i * 3, 27, 3),
        )
        for i, container in enumerate(CONTAINERS)
    ]
    return Tree(
        Element("group", key="root", label="Containers", children=groups),
        focus=KEYS[focus],
    )


def button(i):
    return Element(
        "button",
        key=KEYS[i],
        # Not every screen reader says which group the button is in.
        label=f"{text(i)} {CONTAINERS[i // 2].lower()}",
        actions=["click"],
        bounds=Bounds(2 + i % 2 * 12, i // 2 * 3 + 1, len(text(i)) + 4, 1),
    )


# What's on the button.
def text(i):
    if i % 2 == 0:
        return "Start" if is_halted[i] else "Stop"
    return "Resume" if is_halted[i] else "Pause"


def draw():
    write("\x1b[H\x1b[J")
    for container in CONTAINERS:
        write(f"┌─ {container} ───────────────┐\r\n")
        write("│                         │\r\n")
        write("└─────────────────────────┘\r\n")
    for i in range(4):
        style = "\x1b[7m" if i == focus else ""
        row, col = i // 2 * 3 + 2, i % 2 * 12 + 3
        write(f"\x1b[{row};{col}H{style}[ {text(i)} ]\x1b[0m")
    if client.wanted:
        client.publish(describe())


def press(i):
    is_halted[i] = not is_halted[i]


def on_action(action):
    press(KEYS.index(action.key))


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("containers", write, on_action=on_action)

terminal = termios.tcgetattr(0)
tty.setraw(0)
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
try:
    while True:
        draw()
        data = read()
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if data in (" ", "\r"):  # Space and Enter
            press(focus)
        elif data == "\t":
            focus = (focus + 1) % 4
        elif data == "\x1b[Z":  # Shift+Tab
            focus = (focus - 1) % 4
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    termios.tcsetattr(0, termios.TCSADRAIN, terminal)
