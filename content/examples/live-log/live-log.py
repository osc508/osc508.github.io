import os
import select
import sys
import termios
import tty

from osc508 import Bounds, Client, Element, Tree

STEPS = [
    "Built in 12 seconds",
    "All 48 tests passed",
    "Uploaded 3 files",
    "Deploy finished",
]
GAP = 3  # seconds between two steps

log = []
is_deploying = False


# Describes the screen to screen readers. Runs after every frame.
def describe():
    lines = [
        Element(
            "text",
            key=f"line {i}",
            label=line,
            bounds=Bounds(0, i + 2, len(line), 1),
        )
        for i, line in enumerate(log)
    ]
    children = [
        Element(
            "button",
            key="deploy",
            label="Deploy",
            actions=["click"],
            bounds=Bounds(0, 0, 10, 1),
        ),
        # It isn't live. Each new line is announced by itself instead.
        Element("log", key="log", label="Progress", children=lines),
    ]
    return Tree(
        Element("group", key="root", label="Website", children=children),
        focus="deploy",
    )


def draw():
    write("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n")
    for line in log:
        write(f"\r\n{line}")
    if client.wanted:
        client.publish(describe())


def deploy():
    global is_deploying
    if not is_deploying:
        log.clear()
        is_deploying = True


# Runs when a step is done.
def tick():
    global is_deploying
    line = STEPS[len(log)]
    log.append(line)
    client.announce(line)
    is_deploying = len(log) < len(STEPS)


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("deploy", write, on_action=lambda action: deploy())

terminal = termios.tcgetattr(0)
tty.setraw(0)
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
try:
    while True:
        draw()
        if not select.select([0], [], [], GAP if is_deploying else None)[0]:
            tick()
            continue
        data = read()
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if data in (" ", "\r"):  # Space and Enter
            deploy()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    termios.tcsetattr(0, termios.TCSADRAIN, terminal)
