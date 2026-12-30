import sys

from osc508 import Bounds, Client, Element, Tree

# Each file and folder's name, and the number of the folder it's in.
FILES = [
    ("src", None),
    ("components", 0),
    ("button.tsx", 1),
    ("menu.tsx", 1),
    ("app.ts", 0),
    ("login.ts", 0),
    ("tests", None),
    ("login.test.ts", 6),
    ("package.json", None),
    ("README.md", None),
]
is_open = {0: False, 1: False, 6: False}  # the folders

current = 0
status = ""


# The files and folders on the screen, which are the ones in open folders.
def rows():
    return [i for i in range(len(FILES)) if is_shown(i)]


def is_shown(i):
    folder = FILES[i][1]
    return folder is None or (is_open[folder] and is_shown(folder))


def level(i):
    folder = FILES[i][1]
    return 1 if folder is None else level(folder) + 1


# Describes what's in a folder. What's in an open folder goes inside its element.
def describe_items(folder=None):
    items = []
    inside = [i for i in range(len(FILES)) if FILES[i][1] == folder]
    for pos, i in enumerate(inside, 1):
        name = FILES[i][0]
        actions = ["click"]
        if i in is_open:
            actions.append("collapse" if is_open[i] else "expand")
        items.append(
            Element(
                "treeitem",
                key=name,
                label=name,
                expanded=is_open.get(i),  # None for a file
                selected=i == current,
                level=level(i),
                pos=pos,
                size=len(inside),
                actions=actions,
                bounds=Bounds(0, rows().index(i) + 1, 26, 1),
                children=describe_items(i) if is_open.get(i) else [],
            )
        )
    return items


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        Element("tree", key="files", label="Files", children=describe_items()),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="File explorer", children=children),
        focus=FILES[current][0],
    )


def draw():
    write("\x1b[H\x1b[J┌─ Files ────────────────┐\r\n")
    for i in rows():
        marker = ">" if i == current else " "
        icon = " " if i not in is_open else "-" if is_open[i] else "+"
        text = "  " * (level(i) - 1) + f"{icon} {FILES[i][0]}"
        write(f"│ {marker} {text:<20} │\r\n")
    write("└────────────────────────┘\r\n")
    write(status)
    if client.wanted:
        client.publish(describe())


def move(step):
    global current
    shown = rows()
    current = shown[max(0, min(shown.index(current) + step, len(shown) - 1))]


def right():
    if current not in is_open:
        return
    if is_open[current]:
        move(1)  # to the first file in the folder
    else:
        is_open[current] = True


def left():
    global current
    if is_open.get(current):
        is_open[current] = False
    elif FILES[current][1] is not None:
        current = FILES[current][1]


def enter():
    global status
    if current in is_open:
        is_open[current] = not is_open[current]
    else:
        status = f"Opened {FILES[current][0]}"


def on_action(action):
    global current
    current = [name for name, _ in FILES].index(action.key)
    if action.name == "click":
        enter()
    else:
        is_open[current] = action.name == "expand"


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
        if data == "\x1b[A":  # Up
            move(-1)
        elif data == "\x1b[B":  # Down
            move(1)
        elif data == "\x1b[C":  # Right
            right()
        elif data == "\x1b[D":  # Left
            left()
        elif data == "\x1b[H":  # Home
            move(-len(FILES))
        elif data == "\x1b[F":  # End
            move(len(FILES))
        elif data == "\r":  # Enter
            enter()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
