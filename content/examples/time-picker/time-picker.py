import sys

from osc508 import Bounds, Client, Element, Tree

FIELDS = [("Hours", 23), ("Minutes", 59)]  # with the highest number of each
WIDTH = 13

values = [7, 30]
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = [
        Element(
            "spinbutton",
            key=name,
            label=name,
            num=values[i],  # a number, so without the zero in "07"
            min=0,
            max=highest,
            step=1,
            actions=["increment", "decrement"],
            bounds=Bounds(0, i + 1, WIDTH, 1),
        )
        for i, (name, highest) in enumerate(FIELDS)
    ]
    return Tree(
        Element("group", key="alarm", label="Alarm", children=children),
        focus=FIELDS[focus][0],
    )


def draw():
    write("\x1b[H\x1b[JAlarm\r\n")
    for i, (name, _) in enumerate(FIELDS):
        style = "\x1b[7m" if i == focus else ""
        write(f"{style}{name:9}[{values[i]:02}]\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


# Goes around at both ends: after 59 comes 0.
def change(step):
    values[focus] = (values[focus] + step) % (FIELDS[focus][1] + 1)


def on_action(action):
    global focus
    focus = [name for name, _ in FIELDS].index(action.key)
    change(1 if action.name == "increment" else -1)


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


client = Client("alarm", write, on_action=on_action)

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
        if data in ("\t", "\x1b[Z"):  # Tab, Shift+Tab
            focus = 1 - focus
        elif data == "\x1b[A":  # Up
            change(1)
        elif data == "\x1b[B":  # Down
            change(-1)
        elif data == "\x1b[5~":  # Page Up
            change(5)
        elif data == "\x1b[6~":  # Page Down
            change(-5)
        elif data == "\x1b[H":  # Home
            values[focus] = 0
        elif data == "\x1b[F":  # End
            values[focus] = FIELDS[focus][1]
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
