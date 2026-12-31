import queue
import sys
import threading
import time

from osc508 import Bounds, Client, Element, Tree

LENGTH = 20  # seconds
GAP = 1  # seconds between two ticks

left = LENGTH
due = None  # when the next tick is, while it's running
focus = "start"
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        # It isn't live, or the user would hear every second.
        Element(
            "timer",
            key="timer",
            label="Tea",
            value=clock(),
            bounds=Bounds(0, 0, 9, 1),
        ),
        Element(
            "button",
            key="start",
            label="Pause" if due else "Start",
            actions=["click"],
            bounds=Bounds(0, 2, 9, 1),
        ),
        Element(
            "button",
            key="reset",
            label="Reset",
            actions=["click"],
            bounds=Bounds(10, 2, 9, 1),
        ),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="Kitchen timer", children=children),
        focus=focus,
    )


# The time that's left, for the screen.
def clock():
    return f"{left // 60}:{left % 60:02}"


# The time that's left, in words.
def spoken():
    return "1 second left" if left == 1 else f"{left} seconds left"


def draw():
    start, reset = ("\x1b[7m", "") if focus == "start" else ("", "\x1b[7m")
    write(f"\x1b[H\x1b[JTea  {clock()}\r\n\r\n")
    write(f"{start}[ {'Pause' if due else 'Start'} ]\x1b[0m ")
    write(f"{reset}[ Reset ]\x1b[0m\r\n\r\n{status}")
    if client.wanted:
        client.publish(describe())


# Runs every second.
def tick():
    global left, due, status
    left -= 1
    due += GAP
    if left == 10:
        client.announce(spoken())
    if left == 0:
        due = None
        status = "Your tea is ready"


def press(key):
    global left, due, status
    if key == "start" and due:
        due = None  # pauses it
        return
    if key == "reset" or left == 0:
        left = LENGTH
        status = ""
    due = time.monotonic() + GAP if key == "start" else None


def on_key(key):
    global focus
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        focus = "reset" if focus == "start" else "start"
    elif key in (" ", "\r"):  # Space and Enter
        press(focus)
    elif key == "t":
        client.announce(spoken())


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


client = Client("tea", write, on_action=lambda action: press(action.key))

restore = raw_mode()
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
inputs = queue.Queue()
threading.Thread(target=read_input, daemon=True).start()
try:
    while True:
        draw()
        try:
            data = inputs.get(timeout=max(due - time.monotonic(), 0) if due else None)
        except queue.Empty:
            tick()
            continue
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
