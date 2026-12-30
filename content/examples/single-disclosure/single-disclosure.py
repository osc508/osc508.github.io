import sys

from osc508 import Bounds, Client, Element, Tree

OUTPUT = ["24 tests passed", "1 test failed: login redirect"]

is_open = False


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        Element(
            "button",
            key="call",
            label="Ran npm test",  # without the arrow in front of it
            expanded=is_open,
            controls=["output"] if is_open else [],
            actions=["click", "collapse" if is_open else "expand"],
            bounds=Bounds(0, 0, 14, 1),
        )
    ]
    if is_open:
        lines = [
            Element("text", key=line, label=line, bounds=Bounds(2, row, len(line), 1))
            for row, line in enumerate(OUTPUT, start=1)
        ]
        children.append(Element("group", key="output", label="Output", children=lines))
    return Tree(
        Element("group", key="root", label="Coding agent", children=children),
        focus="call",
    )


def draw():
    arrow = "▾" if is_open else "▸"
    write(f"\x1b[H\x1b[J\x1b[7m{arrow} Ran npm test\x1b[0m\r\n")
    if is_open:
        for line in OUTPUT:
            write(f"  {line}\r\n")
    if client.wanted:
        client.publish(describe())


def toggle():
    global is_open
    is_open = not is_open


def on_action(action):
    global is_open
    if action.name == "click":
        toggle()
    else:
        is_open = action.name == "expand"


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


client = Client("agent", write, on_action=on_action)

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
        if data in (" ", "\r"):  # Space and Enter
            toggle()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
