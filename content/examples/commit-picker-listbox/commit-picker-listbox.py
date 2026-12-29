import sys

from osc508 import Bounds, Client, Element, Tree

COMMITS = [
    ("4e0e2c1", "Ada", "Fix login redirect"),
    ("c5ff174", "Sam", "Add dark mode"),
    ("91b3d07", "Ada", "Speed up search"),
    ("e27a6f5", "Kim", "Update the install guide"),
    ("0d48c9b", "Sam", "Remove unused icons"),
    ("7fa15e2", "Kim", "Sort invoices by date"),
    ("b60c83d", "Ada", "Handle empty passwords"),
    ("3c9e7a4", "Sam", "Translate the menu"),
    ("a8d2f16", "Kim", "Cache profile pictures"),
    ("5b71e0c", "Ada", "Create the project"),
]
ROWS = 5  # how many commits fit on the screen

current = 0
top = 0  # the first commit on the screen
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    options = []
    for i in range(top, top + ROWS):  # only the commits on the screen
        commit, author, message = COMMITS[i]
        options.append(
            Element(
                "option",
                key=commit,
                label=message,
                description=f"{author}, {commit}",
                selected=i == current,
                pos=i + 1,
                size=len(COMMITS),
                actions=["click"],
                bounds=Bounds(0, i - top + 1, 44, 1),
            )
        )
    children = [
        Element("listbox", key="commits", label="Commits", children=options),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="Commit picker", children=children),
        focus=COMMITS[current][0],
    )


def draw():
    write("\x1b[H\x1b[J┌─ Commits ────────────────────────────────┐\r\n")
    for i in range(top, top + ROWS):
        commit, author, message = COMMITS[i]
        marker = ">" if i == current else " "
        write(f"│ {marker} {commit} {author} {message:<26} │\r\n")
    write("└──────────────────────────────────────────┘\r\n")
    write(status)
    if client.wanted:
        client.publish(describe())


def move(to):
    global current, top
    current = max(0, min(to, len(COMMITS) - 1))
    top = max(current - ROWS + 1, min(top, current))  # scrolls it into view


def pick():
    global status
    status = f"Checked out {COMMITS[current][0]}"


def on_action(action):
    move([commit[0] for commit in COMMITS].index(action.key))
    pick()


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


client = Client("commits", write, on_action=on_action)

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
            move(current - 1)
        elif data == "\x1b[B":  # Down
            move(current + 1)
        elif data == "\x1b[H":  # Home
            move(0)
        elif data == "\x1b[F":  # End
            move(len(COMMITS) - 1)
        elif data == "\r":  # Enter
            pick()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
