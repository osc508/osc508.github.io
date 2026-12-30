import sys

from osc508 import Bounds, Client, Element, Tree

# Each paragraph is a link, with the text before and after it and the page that it opens.
PAGES = {
    "Syncing Notes": [
        ("Notes sync every hour, and you can ", "work offline", " in between.", "Working Offline"),
        ("If two devices changed a note, ", "choose a version", " to keep.", "Choosing A Version"),
    ],
    "Working Offline": [
        ("Once you're online, ", "sync your notes", " to send your changes.", "Syncing Notes"),
    ],
    "Choosing A Version": [
        ("Both versions stay until you ", "sync your notes", " again.", "Syncing Notes"),
    ],
}

page = "Syncing Notes"
focus = 0  # 0 is the heading, 1 is the first link


# An element for text on the screen.
def part(role, text, col, row, **options):
    bounds = Bounds(col, row, len(text), 1)
    return Element(role, key=text, label=text, bounds=bounds, **options)


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [part("heading", page, 0, 0, level=1)]
    for row, (before, link, after, _) in enumerate(PAGES[page], start=2):
        parts = [
            part("text", before, 0, row),
            part("link", link, len(before), row, actions=["click"]),
            part("text", after, len(before + link), row),
        ]
        children.append(Element("paragraph", key=f"row {row}", children=parts))
    return Tree(
        Element("region", key="help", label="Help", children=children),
        focus=PAGES[page][focus - 1][1] if focus else page,
    )


def draw():
    write(f"\x1b[H\x1b[J\x1b[1m{page}\x1b[0m\r\n\r\n")
    for i, (before, link, after, _) in enumerate(PAGES[page], start=1):
        style = "\x1b[7m" if i == focus else "\x1b[4m"
        write(f"{before}{style}{link}\x1b[0m{after}\r\n")
    if client.wanted:
        client.publish(describe())


# Opens the page that a link is for, and moves to its heading.
def follow(name):
    global page, focus
    for _, link, _, target in PAGES[page]:
        if link == name:
            page, focus = target, 0
            return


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


client = Client("help", write, on_action=lambda action: follow(action.key))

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
        links = PAGES[page]
        if data == "\r" and focus:
            follow(links[focus - 1][1])
        elif data == "\t":
            focus = focus % len(links) + 1
        elif data == "\x1b[Z":  # Shift+Tab
            focus = focus - 1 if focus > 1 else len(links)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
