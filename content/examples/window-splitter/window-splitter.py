import sys

from osc508 import Bounds, Client, Element, Tree

FILES = {
    "groceries.txt": ["Oat milk and bread", "Tomatoes", "Dark chocolate"],
    "to-do.txt": ["Water the plants", "Call Sam", "Book a train to Malmö"],
    "birthdays.txt": ["Kim, 4 March", "Ada, 19 June", "Sam, 2 November"],
}
NAMES = list(FILES)
TOTAL = 50  # columns for both panes
LEAST = 20  # percent for the left pane
MOST = 80
STEP = 10

split = 40  # percent for the left pane
current = 0
on_splitter = False  # whether the focus is on the splitter instead of the list


# Describes the screen to screen readers. Runs after every frame.
def describe():
    cols = TOTAL * split // 100
    options = [
        Element(
            "option",
            key=name,
            label=name,  # the whole name, even if the pane is too narrow for it
            selected=i == current,
            pos=i + 1,
            size=len(NAMES),
            actions=["click"],
            bounds=Bounds(0, i, cols, 1),
        )
        for i, name in enumerate(NAMES)
    ]
    name = NAMES[current]
    lines = [Element("text", key=f"line {i}", label=line) for i, line in enumerate(FILES[name])]
    children = [
        Element("listbox", key="files", label="Files", children=options),
        Element(
            "separator",
            key="splitter",
            label="Files",  # the pane that it makes wider
            num=split,
            min=LEAST,
            max=MOST,
            step=STEP,
            controls=["files"],
            actions=["increment", "decrement"],
            bounds=Bounds(cols, 0, 1, len(NAMES)),
        ),
        Element("group", key="preview", label=name, children=lines),
    ]
    return Tree(
        Element("region", key="root", label="Notes", children=children),
        focus="splitter" if on_splitter else name,
    )


def draw():
    write("\x1b[H\x1b[J")
    cols = TOTAL * split // 100
    lines = FILES[NAMES[current]]
    for i, name in enumerate(NAMES):
        left = fit(f"{'>' if i == current else ' '} {name}", cols)
        right = fit(lines[i], TOTAL - cols)
        style = "\x1b[7m" if i == current and not on_splitter else ""
        bar = "\x1b[7m│" if on_splitter else "│"
        write(f"{style}{left}\x1b[0m{bar}\x1b[0m {right}\r\n")
    if client.wanted:
        client.publish(describe())


# Cuts the text off or adds spaces to it, so that it fills the pane.
def fit(text, cols):
    return text[:cols].ljust(cols)


def resize(to):
    global split
    split = max(LEAST, min(to, MOST))


def press(key):
    global on_splitter, current
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        on_splitter = not on_splitter
    elif on_splitter:
        if key == "\x1b[D":  # Left
            resize(split - STEP)
        elif key == "\x1b[C":  # Right
            resize(split + STEP)
        elif key == "\x1b[H":  # Home
            resize(LEAST)
        elif key == "\x1b[F":  # End
            resize(MOST)
    elif key == "\x1b[A":  # Up
        current = max(current - 1, 0)
    elif key == "\x1b[B":  # Down
        current = min(current + 1, len(NAMES) - 1)


def on_action(action):
    global current
    if action.name == "increment":
        resize(split + STEP)
    elif action.name == "decrement":
        resize(split - STEP)
    else:
        current = NAMES.index(action.key)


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


client = Client("notes", write, on_action=on_action)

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
        press(data)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
