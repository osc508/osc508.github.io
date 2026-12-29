import sys

from osc508 import Bounds, Client, Element, Tree

TABS = ["Local branches", "Remotes", "Tags"]
COLS = [0, 17, 27]  # where each tab starts on the screen
ITEMS = [
    ["main", "login-redirect", "dark-mode"],
    ["origin", "upstream"],
    ["v1.0.0", "v1.1.0", "v2.0.0"],
]

tab = 0
current = [0, 0, 0]  # the item that the user is on in each tab


# Describes the screen to screen readers. Runs after every frame.
def describe():
    tabs = [
        Element(
            "tab",
            key=f"tab {i}",
            label=name,
            selected=i == tab,
            pos=i + 1,
            size=len(TABS),
            actions=["click"],
            bounds=Bounds(COLS[i], 0, len(name) + 2, 1),
        )
        for i, name in enumerate(TABS)
    ]
    options = [
        Element(
            "option",
            key=item,
            label=item,
            selected=i == current[tab],
            pos=i + 1,
            size=len(ITEMS[tab]),
            actions=["click"],
            bounds=Bounds(0, i + 2, len(item) + 2, 1),
        )
        for i, item in enumerate(ITEMS[tab])
    ]
    children = [
        Element("tablist", key="tabs", label="Branches", children=tabs),
        # The list has the tab's name, because the focus never goes to the tab.
        Element("listbox", key=TABS[tab], label=TABS[tab], children=options),
    ]
    return Tree(
        Element("group", key="root", label="Repository", children=children),
        focus=ITEMS[tab][current[tab]],
    )


def draw():
    write("\x1b[H\x1b[J")
    for i, name in enumerate(TABS):
        style = "\x1b[7m" if i == tab else ""
        write(f"\x1b[1;{COLS[i] + 1}H{style} {name} \x1b[0m")
    write("\r\n")
    for i, item in enumerate(ITEMS[tab]):
        write(f"\r\n{'>' if i == current[tab] else ' '} {item}")
    if client.wanted:
        client.publish(describe())


def on_action(action):
    global tab
    if action.key.startswith("tab "):
        tab = int(action.key[4:])
    elif action.key in ITEMS[tab]:
        current[tab] = ITEMS[tab].index(action.key)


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


client = Client("branches", write, on_action=on_action)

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
        if data == "[":
            tab = (tab - 1) % len(TABS)
        elif data == "]":
            tab = (tab + 1) % len(TABS)
        elif data == "\x1b[A":  # Up
            current[tab] = max(current[tab] - 1, 0)
        elif data == "\x1b[B":  # Down
            current[tab] = min(current[tab] + 1, len(ITEMS[tab]) - 1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
