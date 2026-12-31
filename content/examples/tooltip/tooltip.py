import sys

from osc508 import Bounds, Client, Element, Tree

# Each button, with its tooltip and what it says when it's done.
BUTTONS = [
    ("Fetch", "Gets new commits, but leaves your files alone", "Fetched"),
    ("Pull", "Gets new commits and adds them to your branch", "Pulled"),
    ("Push", "Sends your commits to the server", "Pushed"),
]

focus = 0
is_open = True  # whether the tooltip of the button with the focus is showing
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = []
    for i, (label, tooltip, _) in enumerate(BUTTONS):
        has_tooltip = is_open and i == focus
        children.append(
            Element(
                "button",
                key=label,
                label=label,
                described_by=["tooltip"] if has_tooltip else [],
                actions=["click"],
                bounds=Bounds(left(i), 0, len(label) + 4, 1),
            )
        )
        if has_tooltip:
            children.append(
                Element(
                    "tooltip",
                    key="tooltip",
                    label=tooltip,
                    actions=["dismiss"],
                    bounds=Bounds(left(i), 1, len(tooltip) + 4, 3),
                )
            )
    children.append(Element("status", key="status", value=status))
    return Tree(
        Element("group", key="root", label="Repository", children=children),
        focus=BUTTONS[focus][0],  # never the tooltip
    )


# The column that a button starts in, and its tooltip too.
def left(i):
    return sum(len(label) + 5 for label, _, _ in BUTTONS[:i])


def draw():
    write("\x1b[H\x1b[J")
    for i, (label, _, _) in enumerate(BUTTONS):
        highlight = "\x1b[7m" if i == focus else ""
        write(f"{highlight}[ {label} ]\x1b[0m ")
    if is_open:
        tooltip = BUTTONS[focus][1]
        line = "─" * (len(tooltip) + 2)
        draw_at(left(focus), 1, f"┌{line}┐")
        draw_at(left(focus), 2, f"│ {tooltip} │")
        draw_at(left(focus), 3, f"└{line}┘")
    draw_at(0, 5, status)
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def move(step):
    global focus, is_open
    focus = (focus + step) % len(BUTTONS)
    is_open = True


def press(i):
    global status
    status = BUTTONS[i][2]  # a real program would run Git here


def on_key(key):
    global is_open
    if key == "\t":
        move(1)
    elif key == "\x1b[Z":  # Shift+Tab
        move(-1)
    elif key == "\x1b":  # Escape
        is_open = False
    elif key in (" ", "\r"):
        press(focus)


def on_action(action):
    global is_open
    if action.name == "dismiss":
        is_open = False
    else:
        press([label for label, _, _ in BUTTONS].index(action.key))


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


client = Client("repository", write, on_action=on_action)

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
