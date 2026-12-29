import sys

from osc508 import Bounds, Client, Element, Tree

running = False


# Describes the screen to screen readers. Runs after every frame.
def describe():
    button = Element(
        "button",
        key="server",  # stays the same when the label changes
        label=label(),
        actions=["click"],
        bounds=Bounds(0, 0, len(label()) + 4, 1),
    )
    return Tree(
        Element("group", key="root", label="Dev server", children=[button]),
        focus="server",
    )


def label():
    return "Stop server" if running else "Start server"


def draw():
    write(f"\x1b[H\x1b[J\x1b[7m[ {label()} ]\x1b[0m\x1b[1;3H")
    if client.wanted:
        client.publish(describe())


def press():
    global running
    running = not running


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


client = Client("server", write, on_action=lambda action: press())

restore = raw_mode()
write("\x1b[?1049h")  # the alternate screen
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
            press()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?1049l")
    restore()
