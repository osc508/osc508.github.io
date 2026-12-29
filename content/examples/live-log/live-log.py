import queue
import sys
import threading

from osc508 import Bounds, Client, Element, Tree

STEPS = [
    "Built in 12 seconds",
    "All 48 tests passed",
    "Uploaded 3 files",
    "Deploy finished",
]
GAP = 3  # seconds between two steps

log = []
is_deploying = False


# Describes the screen to screen readers. Runs after every frame.
def describe():
    lines = [
        Element(
            "text",
            key=f"line {i}",
            label=line,
            bounds=Bounds(0, i + 2, len(line), 1),
        )
        for i, line in enumerate(log)
    ]
    children = [
        Element(
            "button",
            key="deploy",
            label="Deploy",
            actions=["click"],
            bounds=Bounds(0, 0, 10, 1),
        ),
        # It isn't live. Each new line is announced by itself instead.
        Element("log", key="log", label="Progress", children=lines),
    ]
    return Tree(
        Element("group", key="root", label="Website", children=children),
        focus="deploy",
    )


def draw():
    write("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n")
    for line in log:
        write(f"\r\n{line}")
    if client.wanted:
        client.publish(describe())


def deploy():
    global is_deploying
    if not is_deploying:
        log.clear()
        is_deploying = True


# Runs when a step is done.
def tick():
    global is_deploying
    line = STEPS[len(log)]
    log.append(line)
    client.announce(line)
    is_deploying = len(log) < len(STEPS)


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


client = Client("deploy", write, on_action=lambda action: deploy())

restore = raw_mode()
write("\x1b[?1049h\x1b[?25l")  # the alternate screen, without a cursor
client.start()
inputs = queue.Queue()
threading.Thread(target=read_input, daemon=True).start()
try:
    while True:
        draw()
        try:
            data = inputs.get(timeout=GAP if is_deploying else None)
        except queue.Empty:
            tick()
            continue
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        if data in (" ", "\r"):  # Space and Enter
            deploy()
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
