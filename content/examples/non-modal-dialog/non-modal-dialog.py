import sys

from osc508 import Bounds, Client, Element, Selection, Tree

FILE = """theme = dark
editor = vim
diff = vim
pager = less"""
FILE_WIDTH, FILE_ROWS = 56, 5
FIELDS = {"find": "Find", "replacement": "Replace with"}
FIELD_WIDTH = 30
BUTTONS = {"next": "Find Next", "replace": "Replace", "close": "Close"}
BUTTON_COLS = {"next": 13, "replace": 27, "close": 39}
TAB_ORDER = [*FIELDS, *BUTTONS, "file"]  # while the dialog is open

opened = False
focus = "file"
values = {"file": FILE, "find": "", "replacement": ""}
selections = dict.fromkeys(values, (0, 0))  # the caret is the second number
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    # The file is always here, also while the dialog is open.
    children = [
        Element(
            "textbox",
            key="file",
            label="config.ini",
            multiline=True,
            value=values["file"],
            selection=Selection(*selections["file"]),
            actions=["focus"],
            bounds=Bounds(0, 0, FILE_WIDTH, FILE_ROWS),
        )
    ]
    if opened:
        children.append(
            Element(
                "dialog",
                key="dialog",
                label="Find and Replace",
                actions=["dismiss"],
                bounds=Bounds(0, 6, 56, 6),
                children=[
                    *[field(key, 7 + i) for i, key in enumerate(FIELDS)],
                    Element("status", key="status", value=status),
                    *[button(key) for key in BUTTONS],
                ],
            )
        )
    return Tree(
        Element("group", key="root", label="Editor", children=children),
        focus=focus,
    )


def field(key, row):
    return Element(
        "textbox",
        key=key,
        label=FIELDS[key],
        value=values[key],
        selection=Selection(*selections[key]) if key == focus else None,
        actions=["focus"],
        bounds=Bounds(16, row, FIELD_WIDTH, 1),
    )


def button(key):
    return Element(
        "button",
        key=key,
        label=BUTTONS[key],
        actions=["click"],
        bounds=Bounds(BUTTON_COLS[key], 10, len(BUTTONS[key]) + 4, 1),
    )


def draw():
    file = values["file"]
    start, end = sorted(selections["file"])
    file = f"{file[:start]}\x1b[7m{file[start:end]}\x1b[0m{file[end:]}"
    write("\x1b[?25l\x1b[H\x1b[J" + file.replace("\n", "\r\n"))
    if opened:
        draw_at(0, 6, "┌─ Find and Replace " + "─" * 35 + "┐")
        for row in range(7, 11):
            draw_at(0, row, "│" + " " * 54 + "│")
        draw_at(0, 11, "└" + "─" * 54 + "┘")
        for i, (key, label) in enumerate(FIELDS.items()):
            draw_at(2, 7 + i, f"{label + ':':>13}")
            draw_at(16, 7 + i, f"\x1b[4m{values[key]:<{FIELD_WIDTH}}\x1b[0m")
        draw_at(2, 9, status)
        for key, label in BUTTONS.items():
            style = "\x1b[7m" if key == focus else ""
            draw_at(BUTTON_COLS[key], 10, f"{style}[ {label} ]\x1b[0m")
    else:
        draw_at(0, 6, "Ctrl+F: Find and Replace")
    if focus in values:
        caret = selections[focus][1]
        if focus == "file":
            row, col = position(caret)
        else:
            row, col = 7 + TAB_ORDER.index(focus), 16 + caret
        draw_at(col, row, "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


# The row and column of a place in the file.
def position(offset):
    before = values["file"][:offset].split("\n")
    return len(before) - 1, len(before[-1])


def move_to(key):
    global focus
    focus = key


def click(key):
    global opened, status
    if key == "next":
        status = find_next()
    elif key == "replace":
        start, end = sorted(selections["file"])
        found = values["file"][start:end]
        if found and found == values["find"]:
            replace_selection("file", values["replacement"])
            status = "Replaced. " + find_next()
        else:
            status = find_next()
    elif key == "close":
        opened = False
        move_to("file")


# Selects the next match in the file, and returns what to say about it.
def find_next():
    file, text = values["file"], values["find"]
    start = file.find(text, max(selections["file"]))
    if start < 0:
        start = file.find(text)  # from the top again
    if not text or start < 0:
        return "No matches"
    selections["file"] = (start, start + len(text))
    row, _ = position(start)
    return f"Line {row + 1}: {file.splitlines()[row]}"


def replace_selection(key, text):
    start, end = sorted(selections[key])
    values[key] = values[key][:start] + text + values[key][end:]
    selections[key] = (start + len(text),) * 2


def press(key):
    global opened, status
    if key == "\x06":  # Ctrl+F
        opened = True
        status = ""
        move_to("find")
    elif opened and key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        step = 1 if key == "\t" else -1
        i = TAB_ORDER.index(focus) + step
        move_to(TAB_ORDER[i % len(TAB_ORDER)])
    elif focus == "file":
        edit(key)
    elif key == "\x1b":  # Escape
        click("close")
    elif focus in FIELDS:
        if key == "\r":  # Enter
            click("next")
        else:
            edit(key)
    elif key in (" ", "\r"):  # Space and Enter
        click(focus)


# Handles a key in the file or in a field.
def edit(key):
    text = values[focus]
    caret = selections[focus][1]
    if key == "\x1b[D":  # Left
        selections[focus] = (max(caret - 1, 0),) * 2
    elif key == "\x1b[C":  # Right
        selections[focus] = (min(caret + 1, len(text)),) * 2
    elif key in ("\x1b[A", "\x1b[B") and focus == "file":  # Up and Down
        lines = text.split("\n")
        row, col = position(caret)
        row += 1 if key == "\x1b[B" else -1
        if 0 <= row < len(lines):
            before = sum(len(line) + 1 for line in lines[:row])
            selections[focus] = (before + min(col, len(lines[row])),) * 2
    elif key == "\x7f":  # Backspace
        start, end = sorted(selections[focus])
        if start == end:
            selections[focus] = (max(start - 1, 0), end)
        replace_selection(focus, "")
    elif key == "\r":  # Enter
        if text.count("\n") < FILE_ROWS - 1:
            replace_selection(focus, "\n")
    elif len(key) == 1 and " " <= key <= "~":
        width = FILE_WIDTH if focus == "file" else FIELD_WIDTH
        line = text.split("\n")[text.count("\n", 0, caret)]
        if len(line) < width - 1:
            replace_selection(focus, key)


def on_action(action):
    if action.name == "dismiss":
        click("close")
    elif action.name == "focus":
        move_to(action.key)
    else:
        click(action.key)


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


client = Client("editor", write, on_action=on_action)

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
