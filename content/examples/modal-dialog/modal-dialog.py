import sys

from osc508 import Bounds, Client, Element, Selection, Tree

FIELDS = {
    "host": "Host",
    "port": "Port",
    "user": "User",
    "database": "Database",
    "certificate": "Certificate",
}
BUTTONS = {"test": "Test Connection", "add": "Add", "cancel": "Cancel"}
BUTTON_COLS = {"test": 18, "add": 38, "cancel": 46}
TAB_ORDER = [*FIELDS, *BUTTONS]
HINT = [
    "For example, /etc/db.pem. Leave it empty",
    "to connect without encryption",
]
WIDTH = 30  # of a field

connection = "No connections"
opened = False
focus = "open"
values = dict.fromkeys(FIELDS, "")
caret = 0  # in the field that has the focus
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    if opened:
        # Only the dialog, and not what's behind it.
        children = [
            Element(
                "dialog",
                key="dialog",
                label="Add Connection",
                actions=["dismiss"],
                bounds=Bounds(2, 4, 56, 11),
                children=[
                    *[field(key, 5 + i) for i, key in enumerate(FIELDS)],
                    Element(
                        "text",
                        key="hint",
                        label=" ".join(HINT),
                        bounds=Bounds(13, 10, 43, 2),
                    ),
                    Element("status", key="status", value=status),
                    *[
                        button(key, label, BUTTON_COLS[key], 13)
                        for key, label in BUTTONS.items()
                    ],
                ],
            )
        ]
    else:
        bounds = Bounds(0, 0, len(connection), 1)
        children = [
            Element("text", key="connection", label=connection, bounds=bounds),
            button("open", "Add Connection", 0, 2),
        ]
    return Tree(
        Element("group", key="root", label="Database client", children=children),
        focus=focus,
    )


def field(key, row):
    return Element(
        "textbox",
        key=key,
        label=FIELDS[key],
        described_by=["hint"] if key == "certificate" else [],
        value=values[key],
        selection=Selection(caret, caret) if key == focus else None,
        actions=["focus"],
        bounds=Bounds(26, row, WIDTH, 1),
    )


def button(key, label, col, row):
    bounds = Bounds(col, row, len(label) + 4, 1)
    return Element(
        "button", key=key, label=label, actions=["click"], bounds=bounds
    )


def draw():
    write(f"\x1b[?25l\x1b[H\x1b[J{connection}")
    draw_button("open", "Add Connection", 0, 2)
    if opened:
        draw_at(2, 4, "┌─ Add Connection " + "─" * 37 + "┐")
        for row in range(5, 14):
            draw_at(2, row, "│" + " " * 54 + "│")
        draw_at(2, 14, "└" + "─" * 54 + "┘")
        for i, (key, label) in enumerate(FIELDS.items()):
            draw_at(4, 5 + i, f"{label + ':':>21}")
            draw_at(26, 5 + i, f"\x1b[4m{values[key]:<{WIDTH}}\x1b[0m")
        draw_at(13, 10, HINT[0])
        draw_at(13, 11, HINT[1])
        draw_at(26, 12, status)
        for key, label in BUTTONS.items():
            draw_button(key, label, BUTTON_COLS[key], 13)
        if focus in FIELDS:
            row = 5 + TAB_ORDER.index(focus)
            draw_at(26 + caret, row, "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_button(key, label, col, row):
    style = "\x1b[7m" if key == focus else ""
    draw_at(col, row, f"{style}[ {label} ]\x1b[0m")


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def move_to(key):
    global focus, caret
    focus = key
    caret = len(values.get(key, ""))


def click(key):
    global connection, opened, values, status
    if key == "test":
        # A real program would connect to the server.
        needed = ["host", "port", "user", "database"]
        complete = all(values[key] for key in needed)
        status = "Connection works" if complete else "Connection incomplete"
    elif key == "open":
        opened = True
        values = dict.fromkeys(FIELDS, "")
        status = ""
        move_to("host")
    elif key in BUTTONS:
        if key == "add":
            host, port = values["host"], values["port"]
            connection = f"Connection: {host}:{port}"
        opened = False
        move_to("open")  # back to the button that opened the dialog


def edit(text, new_caret):
    global caret, status
    values[focus], caret, status = text, new_caret, ""


def press(key):
    global caret
    if opened and key == "\x1b":  # Escape
        click("cancel")
    elif opened and key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        step = 1 if key == "\t" else -1
        i = TAB_ORDER.index(focus) + step
        move_to(TAB_ORDER[i % len(TAB_ORDER)])
    elif focus not in FIELDS:
        if key in (" ", "\r"):  # Space and Enter
            click(focus)
    else:
        text = values[focus]
        if key == "\x1b[D":  # Left
            caret = max(caret - 1, 0)
        elif key == "\x1b[C":  # Right
            caret = min(caret + 1, len(text))
        elif key == "\x7f" and caret > 0:  # Backspace
            edit(text[: caret - 1] + text[caret:], caret - 1)
        elif len(key) == 1 and " " <= key <= "~" and len(text) < WIDTH - 1:
            edit(text[:caret] + key + text[caret:], caret + 1)


def on_action(action):
    if action.name == "dismiss":
        click("cancel")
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


client = Client("database", write, on_action=on_action)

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
