import sys

from osc508 import Bounds, Client, Element, Tree

FILES = ["app.ts", "login.ts", "menu.ts"]
# Each item in the menu, with a key that chooses it and what the status says then.
ITEMS = [
    ("Open", "o", "Opened"),
    ("Stage", "s", "Staged"),
    ("Discard", "d", "Discarded"),
]
HINT = "Press m for a menu"

file = 0  # the current one
item = None  # the current one in the menu, or None when it's closed
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    options = [
        Element(
            "option",
            key=name,
            label=name,
            selected=i == file,
            pos=i + 1,
            size=len(FILES),
            actions=["focus", "show_context_menu"],
            bounds=Bounds(0, i + 1, 24, 1),
        )
        for i, name in enumerate(FILES)
    ]
    children = [
        Element(
            "listbox", key="files", label="Files", description=HINT, children=options
        )
    ]
    if item is not None:
        items = [
            Element(
                "menuitem",
                key=label,
                label=label,
                description=key,
                pos=i + 1,
                size=len(ITEMS),
                actions=["click"],
                bounds=Bounds(7, file + i + 3, 13, 1),
            )
            for i, (label, key, _) in enumerate(ITEMS)
        ]
        children.append(
            Element(
                "menu",
                key="menu",
                label="Actions",
                actions=["dismiss"],
                bounds=Bounds(6, file + 2, 15, len(ITEMS) + 2),
                children=items,
            )
        )
    children.append(Element("status", key="status", value=status))
    return Tree(
        Element("group", key="root", label="Changes", children=children),
        focus=FILES[file] if item is None else ITEMS[item][0],
    )


def draw():
    write("\x1b[H\x1b[J┌─ Files ──────────────┐\r\n")
    for i, name in enumerate(FILES):
        write(f"│ {'>' if i == file else ' '} {name:<18} │\r\n")
    write("└──────────────────────┘\r\n")
    write(f"{HINT}\r\n{status}")
    if item is not None:
        draw_at(6, file + 2, "┌─────────────┐")
        for i, (label, key, _) in enumerate(ITEMS):
            style = "\x1b[7m" if i == item else ""
            draw_at(6, file + i + 3, f"│{style} {label:<10}{key} \x1b[0m│")
        draw_at(6, file + len(ITEMS) + 3, "└─────────────┘")
    # Leaves the terminal's own cursor on the current item, although it's hidden.
    if item is not None:
        draw_at(8, file + item + 3, "")
    else:
        draw_at(4, file + 1, "")
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def move(step):
    global file, item
    if item is not None:
        item = (item + step) % len(ITEMS)
    else:
        file = max(0, min(file + step, len(FILES) - 1))


def open_menu():
    global item, status
    item = 0
    status = ""


def choose(index):
    global item, status
    status = f"{ITEMS[index][2]} {FILES[file]}"
    item = None  # closes the menu, which moves the focus back to the file


def on_key(key):
    global item
    keys = [key for _, key, _ in ITEMS]
    if key == "\x1b[A":  # Up
        move(-1)
    elif key == "\x1b[B":  # Down
        move(1)
    elif item is None:
        if key == "m":
            open_menu()
    elif key == "\x1b":  # Escape
        item = None
    elif key == "\r":  # Enter
        choose(item)
    elif key in keys:
        choose(keys.index(key))


def on_action(action):
    global file, item
    if action.name == "dismiss":
        item = None
    elif action.name == "click":
        choose([label for label, _, _ in ITEMS].index(action.key))
    else:
        file = FILES.index(action.key)
        if action.name == "show_context_menu":
            open_menu()
        else:
            item = None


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


client = Client("changes", write, on_action=on_action)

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
