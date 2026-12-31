import sys

from osc508 import Bounds, Client, Element, Tree

# Each part of the document: the row that it starts on, its role and its text.
BLOCKS = [
    (0, "heading", "Notes"),
    (2, "paragraph", "Notes keeps your ideas in one place, and\nsyncs them between your devices."),
    (5, "heading", "Install"),
    (7, "code", "make install\nnotes login"),
    (10, "note", "Your old notes aren't changed."),
    (12, "heading", "Syncing"),
    (14, "paragraph", "Notes sync every hour, and you can work\noffline in between."),
    (17, "image", "A laptop and a phone, both connected to a server"),
]
DRAWING = "[Laptop] <--> [Server] <--> [Phone]"
STYLES = {"heading": "\x1b[1m", "code": "\x1b[36m", "note": "Note: "}
HEIGHT = 12  # how many rows fit on the screen

current = 0
top = 0  # the first block on the screen


# The row after a block.
def end(i):
    row, _, text = BLOCKS[i]
    return row + len(text.splitlines())


# The last block that fits on the screen.
def last():
    return max(i for i in range(len(BLOCKS)) if end(i) - BLOCKS[top][0] <= HEIGHT)


# Describes the screen to screen readers. Runs after every frame.
def describe():
    first = BLOCKS[top][0]
    children = []
    for row, role, text in BLOCKS[top : last() + 1]:
        element = Element(role, key=f"row {row}")
        if role == "code":
            element.value = text  # code keeps its line breaks
        else:
            element.label = text.replace("\n", " ")  # they're only there to fit the screen
        if role == "heading":
            element.level = 1 if row == 0 else 2
        element.bounds = Bounds(0, row - first, 50, len(text.splitlines()))
        children.append(element)
    document = Element(
        "document",
        key="document",
        label="README.md",
        description=f"Lines {first + 1} to {end(last())} of {end(len(BLOCKS) - 1)}",
        actions=["scroll_up", "scroll_down"],
        bounds=Bounds(0, 0, 50, HEIGHT),
        children=children,
    )
    return Tree(document, focus=f"row {BLOCKS[current][0]}")


def draw():
    write("\x1b[H\x1b[J")
    for i in range(top, last() + 1):
        _, role, text = BLOCKS[i]
        marker = ">" if i == current else " "
        for line in (DRAWING if role == "image" else text).splitlines():
            write(f"{marker} {STYLES.get(role, '')}{line}\x1b[0m\r\n")
        write("\r\n")
    if client.wanted:
        client.publish(describe())


# Moves to a block, and scrolls until all of it is on the screen.
def move(to):
    global current, top
    current = max(0, min(to, len(BLOCKS) - 1))
    top = min(top, current)
    while last() < current:
        top += 1


# Moves to the next or the previous heading, if there is one.
def move_to_heading(step):
    i = current + step
    while 0 <= i < len(BLOCKS):
        if BLOCKS[i][1] == "heading":
            return move(i)
        i += step


def page_down():
    global top
    following = last() + 1
    if following < len(BLOCKS):
        top = following
    move(following)


def page_up():
    global current, top
    before = max(top - 1, 0)
    top = 0
    while last() < before:
        top += 1
    current = top


def on_action(action):
    if action.name == "scroll_down":
        page_down()
    else:
        page_up()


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


client = Client("reader", write, on_action=on_action)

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
        elif data == "\x1b[5~":  # Page Up
            page_up()
        elif data == "\x1b[6~":  # Page Down
            page_down()
        elif data == "\x1b[H":  # Home
            move(0)
        elif data == "\x1b[F":  # End
            move(len(BLOCKS) - 1)
        elif data == "h":
            move_to_heading(1)
        elif data == "H":
            move_to_heading(-1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
