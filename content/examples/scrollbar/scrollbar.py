import sys

from osc508 import Bounds, Client, Element, Tree

RULES = [
    "Welcome to the community garden.",
    "Each plot is 3 metres by 4.",
    "Plots are given out in March.",
    "Water your plot in the morning.",
    "The shed has tools for everybody.",
    "Clean the tools before you put them back.",
    "Compost goes in the green bin.",
    "Dogs have to stay on a lead.",
    "The gate closes at sunset.",
    "Bring your own gloves and seeds.",
    "Harvest day is in early September.",
    "Questions? Ask Kim at plot 7.",
]
ROWS = 5  # how many lines fit on the screen
WIDTH = 42
LAST = len(RULES) - ROWS  # the furthest that it scrolls

top = 0  # the first line on the screen
current = 0  # the line that the user is on
on_scrollbar = False  # whether the focus is there instead of in the text


# Describes the screen to screen readers. Runs after every frame.
def describe():
    lines = [
        Element(
            "text",
            key=f"line {top + i + 1}",
            label=line,
            bounds=Bounds(0, i, WIDTH, 1),
        )
        for i, line in enumerate(RULES[top : top + ROWS])
    ]
    children = [
        Element(
            "group",
            key="rules",
            label="Rules",
            description=f"Lines {top + 1} to {top + ROWS} of {len(RULES)}",
            actions=["scroll_up", "scroll_down"],
            bounds=Bounds(0, 0, WIDTH, ROWS),
            children=lines,
        ),
        Element(
            "scrollbar",
            key="scrollbar",
            label="Rules",
            num=top,
            min=0,
            max=LAST,
            step=1,
            controls=["rules"],
            actions=["increment", "decrement"],
            bounds=Bounds(WIDTH + 1, 0, 1, ROWS),
        ),
    ]
    return Tree(
        Element("region", key="root", label="Garden", children=children),
        focus="scrollbar" if on_scrollbar else f"line {current + 1}",
    )


def draw():
    write("\x1b[H\x1b[J")
    thumb = top * 3 // LAST  # it's two rows high
    for i in range(ROWS):
        style = "\x1b[7m" if not on_scrollbar and top + i == current else ""
        bar = "█" if i in (thumb, thumb + 1) else "│"
        colour = "\x1b[36m" if on_scrollbar else ""
        write(f"{style}{RULES[top + i]:{WIDTH}}\x1b[0m {colour}{bar}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


# Moves the focus this many lines, and scrolls if the new one isn't on the screen.
def move(lines):
    global top, current
    current = max(0, min(current + lines, len(RULES) - 1))
    top = max(current - ROWS + 1, min(top, current))


# Scrolls this many lines, and keeps the current line on the screen.
def scroll(lines):
    global top, current
    top = max(0, min(top + lines, LAST))
    current = max(top, min(current, top + ROWS - 1))


def on_key(key):
    global on_scrollbar
    go = scroll if on_scrollbar else move
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        on_scrollbar = not on_scrollbar
    elif key == "\x1b[A":  # Up
        go(-1)
    elif key == "\x1b[B":  # Down
        go(1)
    elif key == "\x1b[5~":  # Page Up
        go(-ROWS)
    elif key == "\x1b[6~":  # Page Down
        go(ROWS)
    elif key == "\x1b[H":  # Home
        go(-len(RULES))
    elif key == "\x1b[F":  # End
        go(len(RULES))


def on_action(action):
    lines = {"scroll_up": -ROWS, "scroll_down": ROWS, "increment": 1, "decrement": -1}
    scroll(lines[action.name])


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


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


client = Client("garden", write, on_action=on_action)

restore = raw_mode()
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
        on_key(data)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
