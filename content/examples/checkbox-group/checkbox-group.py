import os
import sys
import termios
import tty

from osc508 import Bounds, Client, Element, Tree

OPTIONS = ["Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"]

checked = {"Follow redirects", "Verify certificates"}
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    checkboxes = [
        Element(
            "checkbox",
            key=option,
            label=option,  # without the brackets around the x
            checked=option in checked,
            actions=["click"],
            bounds=Bounds(0, row, len(option) + 4, 1),
        )
        for row, option in enumerate(OPTIONS, start=1)
    ]
    return Tree(
        Element("group", key="request", label="Request options", children=checkboxes),
        focus=OPTIONS[focus],
    )


def draw():
    write("\x1b[H\x1b[JRequest options\r\n")
    for i, option in enumerate(OPTIONS):
        style = "\x1b[7m" if i == focus else ""
        mark = "x" if option in checked else " "
        write(f"{style}[{mark}] {option}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


def toggle(option):
    checked.symmetric_difference_update([option])


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("request", write, on_action=lambda action: toggle(action.key))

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
        if data == " ":
            toggle(OPTIONS[focus])
        elif data == "\t":
            focus = (focus + 1) % len(OPTIONS)
        elif data == "\x1b[Z":  # Shift+Tab
            focus = (focus - 1) % len(OPTIONS)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    termios.tcsetattr(0, termios.TCSADRAIN, terminal)
