import sys
from itertools import count

from osc508 import Bounds, Client, Element, Tree

# The versions, with the newest one first. Each note has a text and the notes under it.
VERSIONS = [
    (
        "Version 2.1",
        [
            ("Search looks inside attachments", []),
            (
                "Sync is faster",
                [("Only changed notes are sent", []), ("Photos wait for Wi-Fi", [])],
            ),
            ("Dark mode follows the system", []),
        ],
    ),
    (
        "Version 2.0",
        [
            ("Notes can be pinned", []),
            ("Notes can be exported", [("As Markdown", []), ("As PDF", [])]),
        ],
    ),
]

current = 0


# An element for text on the screen.
def part(role, text, col, row, **options):
    bounds = Bounds(col, row, len(text), 1)
    return Element(role, label=text, bounds=bounds, **options)


# Describes the screen to screen readers. Runs after every frame.
def describe():
    name, notes = VERSIONS[current]
    rows = count(2)

    # A list of notes. The notes under a note are a list inside its item.
    def notes_list(notes, col):
        items = []
        for pos, (text, more) in enumerate(notes, start=1):
            children = [part("text", text, col, next(rows))]
            if more:
                children.append(notes_list(more, col + 2))
            items.append(
                Element("listitem", key=text, pos=pos, size=len(notes), children=children)
            )
        return Element("list", children=items)

    heading = part("heading", name, 0, 0, key=name, level=1)
    children = [heading, notes_list(notes, 2)]
    return Tree(
        Element("region", key="notes", label="Release Notes", children=children), focus=name
    )


def draw():
    name, notes = VERSIONS[current]
    write(f"\x1b[H\x1b[J\x1b[1m{name}\x1b[0m\r\n\r\n")
    draw_notes(notes, "")
    if client.wanted:
        client.publish(describe())


def draw_notes(notes, indent):
    for text, more in notes:
        write(f"{indent}- {text}\r\n")
        draw_notes(more, indent + "  ")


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


client = Client("release-notes", write)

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
        if data == "\x1b[C":  # Right
            current = min(current + 1, len(VERSIONS) - 1)
        elif data == "\x1b[D":  # Left
            current = max(current - 1, 0)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
