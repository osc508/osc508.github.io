import sys

from osc508 import Bounds, Client, Element, Selection, Tree

FIELDS = {"summary": "Summary", "description": "Description"}
TAB_ORDER = [*FIELDS, "commit"]
ROWS = {"summary": 0, "description": 2, "commit": 7}
HEIGHTS = {"summary": 1, "description": 4}
COL = 13  # where the fields start
WIDTH = 40  # of a field

focus = "summary"
values = dict.fromkeys(FIELDS, "")
caret = 0  # in the field that has the focus
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        *[field(key) for key in FIELDS],
        Element(
            "button",
            key="commit",
            label="Commit",
            actions=["click"],
            bounds=Bounds(COL, ROWS["commit"], 10, 1),
        ),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="New commit", children=children),
        focus=focus,
    )


def field(key):
    return Element(
        "textbox",
        key=key,
        label=FIELDS[key],
        multiline=key == "description",
        placeholder="Optional" if key == "description" else None,
        value=values[key],
        selection=Selection(caret, caret) if key == focus else None,
        actions=["focus"],
        bounds=Bounds(COL, ROWS[key], WIDTH, HEIGHTS[key]),
    )


def draw():
    write("\x1b[?25l\x1b[H\x1b[J")
    for key, label in FIELDS.items():
        draw_at(0, ROWS[key], f"{label}:")
        lines = values[key].split("\n")
        for i in range(HEIGHTS[key]):
            line = lines[i] if i < len(lines) else ""
            draw_at(COL, ROWS[key] + i, f"\x1b[4m{line:<{WIDTH}}\x1b[0m")
    if not values["description"]:
        draw_at(COL, ROWS["description"], "\x1b[2;4mOptional\x1b[0m")
    style = "\x1b[7m" if focus == "commit" else ""
    draw_at(COL, ROWS["commit"], f"{style}[ Commit ]\x1b[0m")
    draw_at(COL, 9, status)
    if focus in FIELDS:
        line, col = position()
        draw_at(COL + col, ROWS[focus] + line, "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


# The line that the caret is on, and how far along it.
def position():
    before = values[focus][:caret].split("\n")
    return len(before) - 1, len(before[-1])


def move_to(key):
    global focus, caret
    focus = key
    caret = len(values.get(key, ""))


def move_line(step):
    global caret
    lines = values[focus].split("\n")
    line, col = position()
    line += step
    if 0 <= line < len(lines):
        start = sum(len(other) + 1 for other in lines[:line])
        caret = start + min(col, len(lines[line]))


def edit(text, new_caret):
    global caret, status
    lines = text.split("\n")
    if len(lines) <= HEIGHTS[focus] and max(map(len, lines)) < WIDTH:
        values[focus], caret, status = text, new_caret, ""


def commit():
    global values, caret, status
    if values["summary"]:
        # A real program would run Git.
        status = f"Committed: {values['summary']}"
        values = dict.fromkeys(FIELDS, "")
        caret = 0
    else:
        status = "Enter a summary first"


def press(key):
    global caret
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        step = 1 if key == "\t" else -1
        i = TAB_ORDER.index(focus) + step
        move_to(TAB_ORDER[i % len(TAB_ORDER)])
    elif focus == "commit":
        if key in (" ", "\r"):  # Space and Enter
            commit()
    else:
        text = values[focus]
        if key == "\x1b[D":  # Left
            caret = max(caret - 1, 0)
        elif key == "\x1b[C":  # Right
            caret = min(caret + 1, len(text))
        elif key == "\x1b[A":  # Up
            move_line(-1)
        elif key == "\x1b[B":  # Down
            move_line(1)
        elif key == "\r" and focus == "summary":  # Enter
            commit()
        elif key == "\r":
            edit(text[:caret] + "\n" + text[caret:], caret + 1)
        elif key == "\x7f" and caret > 0:  # Backspace
            edit(text[: caret - 1] + text[caret:], caret - 1)
        elif len(key) == 1 and " " <= key <= "~":
            edit(text[:caret] + key + text[caret:], caret + 1)


def on_action(action):
    if action.name == "focus":
        move_to(action.key)
    else:
        commit()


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


client = Client("commit", write, on_action=on_action)

restore = raw_mode()
write("\x1b[?1049h")  # the alternate screen
client.start()
try:
    while True:
        draw()
        data = read()
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        for key in [data] if data.startswith("\x1b") else data:
            press(key)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
