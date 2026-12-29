import queue
import sys
import threading

from osc508 import Bounds, Client, Element, Tree

WIDTH = 40  # of the bar on the screen
SIZE = 5  # of the part that moves while the length isn't known
GAP = 0.25  # seconds between two frames

status = ""
percent = 0
frames = 0  # since the install started


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        Element(
            "button",
            key="update",
            label="Update",
            actions=["click"],
            bounds=Bounds(0, 0, 10, 1),
        ),
        # Says what's happening, but not how far along it is.
        Element("status", key="status", value=status, bounds=Bounds(0, 2, WIDTH, 1)),
    ]
    if status == "Downloading":
        children.append(
            Element(
                "progressbar",
                key="download",
                label="Download",
                num=percent,
                min=0,
                max=100,
                bounds=Bounds(0, 3, WIDTH, 1),
            )
        )
    if status == "Installing":
        # Without a number, because nobody knows how long it takes.
        children.append(
            Element(
                "progressbar",
                key="install",
                label="Install",
                bounds=Bounds(0, 3, WIDTH, 1),
            )
        )
    return Tree(
        Element("group", key="root", label="Updater", children=children),
        focus="update",
    )


# The bar on the screen.
def bar():
    if status == "Downloading":
        full = percent * WIDTH // 100
        return "#" * full + "-" * (WIDTH - full) + f" {percent}%"
    if status == "Installing":
        start = frames % (WIDTH - SIZE + 1)
        return "-" * start + "#" * SIZE + "-" * (WIDTH - SIZE - start)
    return ""


def draw():
    write(f"\x1b[H\x1b[J\x1b[7m[ Update ]\x1b[0m\r\n\r\n{status}\r\n{bar()}")
    if client.wanted:
        client.publish(describe())


def is_busy():
    return status in ("Downloading", "Installing")


def update():
    global status, percent, frames
    if not is_busy():
        status = "Downloading"
        percent = 0
        frames = 0


# Runs several times a second while there's something to wait for.
def tick():
    global status, percent, frames
    if percent < 100:
        percent += 2
    elif status == "Downloading":
        # Shows 100% for one frame first, so that it's read out.
        status = "Installing"
    else:
        frames += 1
        if frames == 20:
            status = "Update installed"


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


# Reads the keyboard in the background, so that the program can also wait for
# something else. It ends with Ctrl+C, and then the client reads what's left.
def read_input():
    data = ""
    while "\x03" not in data:
        data = read()
        inputs.put(data)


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


client = Client("updater", write, on_action=lambda action: update())

restore = raw_mode()
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
inputs = queue.Queue()
threading.Thread(target=read_input, daemon=True).start()
try:
    while True:
        draw()
        try:
            data = inputs.get(timeout=GAP if is_busy() else None)
        except queue.Empty:
            tick()
            continue
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if data in (" ", "\r"):  # Space and Enter
            update()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
