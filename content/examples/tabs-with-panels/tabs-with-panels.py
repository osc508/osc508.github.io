import sys

from osc508 import Bounds, Client, Element, Tree

TABS = ["General", "Display", "Sound"]
COLS = [0, 10, 20]  # where each tab starts on the screen
OPTIONS = [
    ["Save when I leave", "Check spelling"],
    ["Line numbers", "Wrap long lines"],
    ["Ring the bell", "Typing sounds"],
]

tab = 0
focus = "General"  # a tab or an option
checked = {"Save when I leave", "Line numbers"}


# Describes the screen to screen readers. Runs after every frame.
def describe():
    tabs = [
        Element(
            "tab",
            key=name,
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
            "checkbox",
            key=option,
            label=option,
            checked=option in checked,
            actions=["click"],
            bounds=Bounds(0, i + 2, len(option) + 4, 1),
        )
        for i, option in enumerate(OPTIONS[tab])
    ]
    children = [
        Element("tablist", key="tabs", label="Settings", children=tabs),
        # Only the panel that's on the screen is in the tree.
        Element("tabpanel", key=f"panel {tab}", label=TABS[tab], children=options),
    ]
    return Tree(
        Element("group", key="root", label="Notebook", children=children), focus=focus
    )


def draw():
    write("\x1b[H\x1b[J")
    for i, name in enumerate(TABS):
        text = f"[{name}]" if i == tab else f" {name} "
        write(f"\x1b[1;{COLS[i] + 1}H{style(name)}{text}\x1b[0m")
    write("\r\n")
    for option in OPTIONS[tab]:
        mark = "x" if option in checked else " "
        write(f"\r\n{style(option)}[{mark}] {option}\x1b[0m")
    if client.wanted:
        client.publish(describe())


def style(key):
    return "\x1b[7m" if key == focus else ""


def on_key(key):
    global focus
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        stops = [TABS[tab], *OPTIONS[tab]]
        step = 1 if key == "\t" else -1
        focus = stops[(stops.index(focus) + step) % len(stops)]
    elif focus in TABS and key == "\x1b[D":  # Left
        show((tab - 1) % len(TABS))
    elif focus in TABS and key == "\x1b[C":  # Right
        show((tab + 1) % len(TABS))
    elif focus not in TABS and key == " ":
        checked.symmetric_difference_update([focus])


def show(i):
    global tab, focus
    tab = i
    focus = TABS[i]


def on_action(action):
    global focus
    if action.key in TABS:
        show(TABS.index(action.key))
    elif action.key in OPTIONS[tab]:
        focus = action.key
        checked.symmetric_difference_update([focus])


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


client = Client("settings", write, on_action=on_action)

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
