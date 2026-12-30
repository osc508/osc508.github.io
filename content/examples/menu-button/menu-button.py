import sys

from osc508 import Bounds, Client, Element, Tree

ITEMS = ["File", "Folder", "Link"]

item = None  # the current one in the menu, or None when it's closed
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    is_open = item is not None
    children = [
        Element(
            "button",
            key="new",
            label="New",
            expanded=is_open,
            controls=["menu"] if is_open else [],
            actions=["click"],
            bounds=Bounds(0, 0, 9, 1),
        )
    ]
    if is_open:
        items = [
            Element(
                "menuitem",
                key=label,
                label=label,
                pos=i + 1,
                size=len(ITEMS),
                actions=["click"],
                bounds=Bounds(1, i + 2, 10, 1),
            )
            for i, label in enumerate(ITEMS)
        ]
        children.append(
            Element(
                "menu",
                key="menu",
                label="New",
                actions=["dismiss"],
                bounds=Bounds(0, 1, 12, len(ITEMS) + 2),
                children=items,
            )
        )
    children.append(Element("status", key="status", value=status))
    return Tree(
        Element("group", key="root", label="File manager", children=children),
        focus=ITEMS[item] if is_open else "new",
    )


def draw():
    write(f"\x1b[H\x1b[J{highlight('[ New v ]', item is None)}")
    draw_at(0, 7, status)
    if item is not None:
        draw_at(0, 1, "┌──────────┐")
        for i, label in enumerate(ITEMS):
            draw_at(0, i + 2, f"│{highlight(f' {label:<9}', i == item)}│")
        draw_at(0, len(ITEMS) + 2, "└──────────┘")
    # Leaves the terminal's own cursor on the current item, although it's hidden.
    draw_at(2, 0 if item is None else item + 2, "")
    if client.wanted:
        client.publish(describe())


def highlight(text, is_current):
    return f"\x1b[7m{text}\x1b[0m" if is_current else text


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def open_menu(index):
    global item, status
    item = index
    status = ""


def choose():
    global item, status
    status = f"{ITEMS[item]} created"
    item = None  # closes the menu, which moves the focus back to the button


def on_key(key):
    global item
    if item is None:
        if key in ("\r", " ", "\x1b[B"):  # Enter, Space and Down
            open_menu(0)
        elif key == "\x1b[A":  # Up
            open_menu(len(ITEMS) - 1)
    elif key == "\x1b[A":  # Up
        item = (item - 1) % len(ITEMS)
    elif key == "\x1b[B":  # Down
        item = (item + 1) % len(ITEMS)
    elif key in ("\r", " "):  # Enter and Space
        choose()
    elif key == "\x1b":  # Escape
        item = None


def on_action(action):
    global item
    if action.name == "dismiss":
        item = None
    elif action.key == "new":
        if item is None:
            open_menu(0)
        else:
            item = None
    else:
        item = ITEMS.index(action.key)
        choose()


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


client = Client("files", write, on_action=on_action)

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
