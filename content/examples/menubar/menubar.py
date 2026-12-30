import sys

from osc508 import Bounds, Client, Element, Tree

MENUS = [
    ("File", ["Open", "Rename", "Delete"]),
    ("Edit", ["Cut", "Copy", "Paste"]),
    ("View", ["Hidden Files", "Sort By Name", "Sort By Size"]),
]

menu = 0  # the current one
item = None  # the current one in the open menu, or None when it's closed
hidden_files = False
sort = "Sort By Name"
status = ""


# Items that turn on and off have a role of their own, and so do items that
# belong together, where only one is on at a time.
def role_of(label):
    if label == "Hidden Files":
        return "menuitemcheckbox"
    return "menuitemradio" if label.startswith("Sort") else "menuitem"


def is_checked(label):
    if role_of(label) == "menuitem":
        return None
    return hidden_files if label == "Hidden Files" else label == sort


# Describes the screen to screen readers. Runs after every frame.
def describe():
    is_open = item is not None
    titles = [
        Element(
            "menuitem",
            key=label,
            label=label,
            expanded=is_open and i == menu,
            controls=[f"{label} menu"] if is_open and i == menu else [],
            pos=i + 1,
            size=len(MENUS),
            actions=["click"],
            bounds=Bounds(i * 6, 0, 6, 1),
        )
        for i, (label, _) in enumerate(MENUS)
    ]
    children = [Element("menubar", key="menubar", label="Main menu", children=titles)]
    title, items = MENUS[menu]
    if is_open:
        described = [
            Element(
                role_of(label),
                key=label,
                label=label,
                checked=is_checked(label),
                pos=i + 1,
                size=len(items),
                actions=["click"],
                bounds=Bounds(menu * 6 + 1, i + 2, 18, 1),
            )
            for i, label in enumerate(items)
        ]
        children.append(
            Element(
                "menu",
                key=f"{title} menu",
                label=title,
                actions=["dismiss"],
                bounds=Bounds(menu * 6, 1, 20, len(items) + 2),
                children=described,
            )
        )
    children.append(Element("status", key="status", value=status))
    return Tree(
        Element("group", key="root", label="File manager", children=children),
        focus=items[item] if is_open else title,
    )


def draw():
    write("\x1b[H\x1b[J")
    for i, (label, _) in enumerate(MENUS):
        write(highlight(f" {label} ", i == menu))
    draw_at(0, 7, status)
    if item is not None:
        col = menu * 6
        items = MENUS[menu][1]
        draw_at(col, 1, f"┌{'─' * 18}┐")
        for i, label in enumerate(items):
            mark = "*" if is_checked(label) else " "
            text = highlight(f" {mark} {label:<15}", i == item)
            draw_at(col, i + 2, f"│{text}│")
        draw_at(col, len(items) + 2, f"└{'─' * 18}┘")
    # Leaves the terminal's own cursor on the current item, although it's hidden.
    draw_at(menu * 6 + 1, 0 if item is None else item + 2, "")
    if client.wanted:
        client.publish(describe())


def highlight(text, is_current):
    return f"\x1b[7m{text}\x1b[0m" if is_current else text


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


# Up and down. In a closed menu, down opens it on the first item and up on the last.
def move_item(step):
    global item, status
    length = len(MENUS[menu][1])
    if item is None:
        item = 0 if step > 0 else length - 1
    else:
        item = (item + step) % length
    status = ""


# Left and right. An open menu closes, and the one beside it opens.
def move_menu(step):
    global menu, item
    menu = (menu + step) % len(MENUS)
    if item is not None:
        item = 0


def choose():
    global item, hidden_files, sort, status
    label = MENUS[menu][1][item]
    role = role_of(label)
    if role == "menuitemcheckbox":
        hidden_files = not hidden_files
    if role == "menuitemradio":
        sort = label
    if role == "menuitem":
        status = f"{label} chosen"
    else:
        status = f"{label} {'on' if is_checked(label) else 'off'}"
    item = None  # closes the menu


def on_key(key):
    global item
    if key == "\x1b[A":  # Up
        move_item(-1)
    elif key == "\x1b[B":  # Down
        move_item(1)
    elif key == "\x1b[C":  # Right
        move_menu(1)
    elif key == "\x1b[D":  # Left
        move_menu(-1)
    elif key == "\x1b":  # Escape
        item = None
    elif key in ("\r", " "):  # Enter and Space
        if item is None:
            move_item(1)
        else:
            choose()


def on_action(action):
    global menu, item
    titles = [label for label, _ in MENUS]
    if action.name == "dismiss":
        item = None
    elif action.key in titles:
        is_open = item is not None and action.key == titles[menu]
        menu = titles.index(action.key)
        item = None if is_open else 0
    else:
        item = MENUS[menu][1].index(action.key)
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
