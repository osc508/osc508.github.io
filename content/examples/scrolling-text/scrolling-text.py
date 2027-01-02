import sys

from osc508 import Bounds, Client, Element, Tree

# The start of The Raven, by Edgar Allan Poe
POEM = [
    "Once upon a midnight dreary, while I pondered, weak and weary,",
    "Over many a quaint and curious volume of forgotten lore—",
    "While I nodded, nearly napping, suddenly there came a tapping,",
    "As of some one gently rapping, rapping at my chamber door.",
    "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
    "Only this and nothing more.”",
    "Ah, distinctly I remember it was in the bleak December;",
    "And each separate dying ember wrought its ghost upon the floor.",
    "Eagerly I wished the morrow;—vainly I had sought to borrow",
    "From my books surcease of sorrow—sorrow for the lost Lenore—",
    "For the rare and radiant maiden whom the angels name Lenore—",
    "Nameless here for evermore.",
    "And the silken, sad, uncertain rustling of each purple curtain",
    "Thrilled me—filled me with fantastic terrors never felt before;",
    "So that now, to still the beating of my heart, I stood repeating",
    "“’Tis some visitor entreating entrance at my chamber door—",
    "Some late visitor entreating entrance at my chamber door;—",
    "This it is and nothing more.”",
    "Presently my soul grew stronger; hesitating then no longer,",
    "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
    "But the fact is I was napping, and so gently you came rapping,",
    "And so faintly you came tapping, tapping at my chamber door,",
    "That I scarce was sure I heard you”—here I opened wide the door;—",
    "Darkness there and nothing more.",
]
ROWS = 8  # how many lines fit on the screen
WIDTH = 66
LAST = len(POEM) - ROWS  # the furthest that it scrolls

top = 0  # the first line on the screen
current = 0  # the line that the user is on


# Describes the whole poem to screen readers, with the lines that are out of view.
def describe():
    lines = [
        Element(
            "text",
            key=f"line {i + 1}",
            label=line,
            actions=["scroll_into_view"],
            # Only a line that's on the screen has a place there.
            bounds=Bounds(0, i - top, WIDTH, 1) if top <= i < top + ROWS else None,
        )
        for i, line in enumerate(POEM)
    ]
    root = Element(
        "region",
        key="root",
        label="The Raven",
        description=f"Lines {top + 1} to {top + ROWS} of {len(POEM)}",
        actions=["scroll_up", "scroll_down"],
        bounds=Bounds(0, 0, WIDTH, ROWS),
        children=lines,
    )
    return Tree(root, focus=f"line {current + 1}")


def draw():
    write("\x1b[H\x1b[J")
    for i in range(top, top + ROWS):
        style = "\x1b[7m" if i == current else ""
        write(f"{style}{POEM[i]}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


# Scrolls as little as it takes to show a line.
def show(line):
    global top
    top = max(line - ROWS + 1, min(top, line))


# Moves the focus this many lines, and scrolls if the new one isn't on the screen.
def move(lines):
    global current
    current = max(0, min(current + lines, len(POEM) - 1))
    show(current)


# Scrolls this many lines, and keeps the focus on the screen.
def scroll(lines):
    global top, current
    top = max(0, min(top + lines, LAST))
    current = max(top, min(current, top + ROWS - 1))


def on_key(key):
    if key == "\x1b[A":  # Up
        move(-1)
    elif key == "\x1b[B":  # Down
        move(1)
    elif key == "\x1b[5~":  # Page Up
        move(-ROWS)
    elif key == "\x1b[6~":  # Page Down
        move(ROWS)
    elif key == "\x1b[H":  # Home
        move(-len(POEM))
    elif key == "\x1b[F":  # End
        move(len(POEM))


def on_action(action):
    if action.name == "scroll_into_view":
        # A screen reader has got to this line. The focus stays where it is.
        show(int(action.key.removeprefix("line ")) - 1)
    else:
        scroll(-ROWS if action.name == "scroll_up" else ROWS)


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


client = Client("raven", write, on_action=on_action)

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
