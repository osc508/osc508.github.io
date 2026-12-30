import sys

from osc508 import Bounds, Client, Element, Selection, Tree

COL = 22  # where the fields start
WIDTH = 30  # of a field
ROWS = {"server": 0, "password": 2, "proxy": 4}
ERRORS = {
    "server": "Enter a server",
    "password": "Enter a password",
    "proxy": "Enter a proxy server",
}

focus = "server"
values = {"server": "", "password": "", "proxy": ""}
caret = 0  # in the field with the focus
use_proxy = False
invalid = set()  # the fields that have an error
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        text_field("server", label="Server", required=True),
        text_field("password", label="Password", required=True, secret=True),
        Element(
            "checkbox",
            key="use-proxy",
            label="Proxy server",
            checked=use_proxy,
            actions=["click"],
            bounds=Bounds(0, ROWS["proxy"], 16, 1),
        ),
        text_field("proxy", labelled_by=["use-proxy"], disabled=not use_proxy),
        Element(
            "button",
            key="connect",
            label="Connect",
            actions=["click"],
            bounds=Bounds(COL, 6, 11, 1),
        ),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="New connection", children=children),
        focus=focus,
    )


def text_field(key, **properties):
    field = Element(
        "textbox",
        key=key,
        invalid=key in invalid,
        description=ERRORS[key] if key in invalid else None,
        actions=["focus"] if enabled(key) else [],
        bounds=Bounds(COL, ROWS[key], WIDTH, 1),
        **properties,
    )
    if not field.secret:  # a password never leaves the program
        field.value = values[key]
        field.selection = Selection(caret, caret) if key == focus else None
    return field


def draw():
    write("\x1b[?25l\x1b[H\x1b[J")
    draw_at(0, ROWS["server"], "Server (required):")
    draw_at(0, ROWS["password"], "Password (required):")
    style = "\x1b[7m" if focus == "use-proxy" else ""
    mark = "x" if use_proxy else " "
    draw_at(0, ROWS["proxy"], f"{style}[{mark}] Proxy server\x1b[0m")
    for key, row in ROWS.items():
        text = "*" * len(values[key]) if key == "password" else values[key]
        style = "\x1b[4m" if enabled(key) else "\x1b[2;4m"
        draw_at(COL, row, f"{style}{text:<{WIDTH}}\x1b[0m")
        if key in invalid:
            draw_at(COL, row + 1, ERRORS[key])
    style = "\x1b[7m" if focus == "connect" else ""
    draw_at(COL, 6, f"{style}[ Connect ]\x1b[0m")
    draw_at(COL, 8, status)
    if focus in ROWS:
        draw_at(COL + caret, ROWS[focus], "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def enabled(key):
    return key != "proxy" or use_proxy


def move_to(key):
    global focus, caret
    focus = key
    caret = len(values.get(key, ""))


# Moves to the next or the previous control, and skips a disabled one.
def move(step):
    keys = ["server", "password", "use-proxy", "proxy", "connect"]
    keys = [key for key in keys if enabled(key)]
    move_to(keys[(keys.index(focus) + step) % len(keys)])


def edit(text, new_caret):
    global caret, status
    if len(text) < WIDTH:
        values[focus], caret, status = text, new_caret, ""
        invalid.discard(focus)


# Presses the check box or the button.
def click(key):
    global use_proxy, status
    if key == "connect":
        connect()
    else:
        use_proxy = not use_proxy
        invalid.discard("proxy")
        status = ""


def connect():
    global status
    invalid.clear()
    invalid.update(key for key in ROWS if enabled(key) and not values[key])
    if invalid:
        status = f"Not connected: {len(invalid)} to fix"
        move_to(next(key for key in ROWS if key in invalid))
    else:
        # A real program would connect to the server.
        status = f"Connected to {values['server']}"


def press(key):
    if key == "\t":
        move(1)
    elif key == "\x1b[Z":  # Shift+Tab
        move(-1)
    elif focus not in ROWS:
        if key in (" ", "\r"):  # Space and Enter
            click(focus)
    elif key == "\r":  # Enter
        connect()
    else:
        type_in(values[focus], key)


# Handles a key in a field.
def type_in(value, key):
    global caret
    if key == "\x1b[D":  # Left
        caret = max(caret - 1, 0)
    elif key == "\x1b[C":  # Right
        caret = min(caret + 1, len(value))
    elif key == "\x7f" and caret > 0:  # Backspace
        edit(value[: caret - 1] + value[caret:], caret - 1)
    elif len(key) == 1 and " " <= key <= "~":
        edit(value[:caret] + key + value[caret:], caret + 1)


def on_action(action):
    move_to(action.key)
    if action.name == "click":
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


client = Client("connect", write, on_action=on_action)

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
