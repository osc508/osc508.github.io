import queue
import sys
import threading
import time

from osc508 import Bounds, Client, Element, Tree

METERS = ["CPU", "Memory", "Disk"]
# A real program would ask the system for these. Each line is one reading.
READINGS = [
    [30, 72, 55],
    [45, 81, 55],
    [38, 92, 56],
    [60, 94, 56],
    [35, 78, 56],
]
GAP = 3  # seconds between two readings
HIGH = 90
WIDTH = 33

reading = 0
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        Element(
            "meter",
            key=name,
            label=name,  # without the number
            description="Almost full" if is_high(i) else None,  # it's red on the screen
            num=READINGS[reading][i],
            min=0,
            max=100,
            bounds=Bounds(0, i + 1, WIDTH, 1),
        )
        for i, name in enumerate(METERS)
    ]
    children.append(Element("status", key="status", value=status()))
    return Tree(
        Element("group", key="root", label="Server", children=children),
        focus=METERS[focus],
    )


def is_high(i):
    return READINGS[reading][i] >= HIGH


def status():
    for i, name in enumerate(METERS):
        if is_high(i):
            return f"{name} is almost full"
    return ""


def draw():
    write("\x1b[H\x1b[JServer\r\n")
    for i, name in enumerate(METERS):
        number = READINGS[reading][i]
        bar = "#" * (number // 5) + "-" * (20 - number // 5)
        style = ("\x1b[7m" if i == focus else "") + ("\x1b[31m" if is_high(i) else "")
        write(f"{style}{name:8}{bar} {number:3}%\x1b[0m\r\n")
    write(f"\r\n{status()}")
    if client.wanted:
        client.publish(describe())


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


client = Client("monitor", write)

restore = raw_mode()
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
inputs = queue.Queue()
threading.Thread(target=read_input, daemon=True).start()
due = time.monotonic() + GAP  # when the next reading is
try:
    while True:
        draw()
        try:
            data = inputs.get(timeout=max(due - time.monotonic(), 0))
        except queue.Empty:
            reading = (reading + 1) % len(READINGS)
            due += GAP
            continue
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if data == "\x1b[A":  # Up
            focus = max(focus - 1, 0)
        elif data == "\x1b[B":  # Down
            focus = min(focus + 1, len(METERS) - 1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
