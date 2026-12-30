import sys

from osc508 import Bounds, Client, Element, Tree

SETTINGS = ["Line numbers", "Word wrap", "Autosave"]
WIDTH = 23

on = {"Line numbers"}
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    switches = [
        Element(
            "switch",
            key=setting,
            label=setting,  # without "On" or "Off"
            checked=setting in on,
            actions=["click"],
            bounds=Bounds(0, row, WIDTH, 1),
        )
        for row, setting in enumerate(SETTINGS, start=1)
    ]
    return Tree(
        Element("group", key="settings", label="Settings", children=switches),
        focus=SETTINGS[focus],
    )


def draw():
    write("\x1b[H\x1b[JSettings\r\n")
    for i, setting in enumerate(SETTINGS):
        style = "\x1b[7m" if i == focus else ""
        state = "(  O) On " if setting in on else "(O  ) Off"
        write(f"{style}{setting:14}{state}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


def toggle(setting):
    on.symmetric_difference_update([setting])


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


client = Client("settings", write, on_action=lambda action: toggle(action.key))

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
        if data in (" ", "\r"):
            toggle(SETTINGS[focus])
        elif data == "\t":
            focus = (focus + 1) % len(SETTINGS)
        elif data == "\x1b[Z":  # Shift+Tab
            focus = (focus - 1) % len(SETTINGS)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
