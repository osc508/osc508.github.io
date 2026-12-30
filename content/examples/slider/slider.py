import sys

from osc508 import Bounds, Client, Element, Tree

SLIDERS = ["Master", "Music", "Effects"]
STEP = 5
WIDTH = 35

volume = {"Master": 80, "Music": 50, "Effects": 65}
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    sliders = [
        Element(
            "slider",
            key=name,
            label=name,  # without the number
            num=volume[name],
            min=0,
            max=100,
            step=STEP,
            actions=["increment", "decrement"],
            bounds=Bounds(0, row, WIDTH, 1),
        )
        for row, name in enumerate(SLIDERS, start=1)
    ]
    return Tree(
        Element("group", key="mixer", label="Volume", children=sliders),
        focus=SLIDERS[focus],
    )


def draw():
    write("\x1b[H\x1b[JVolume\r\n")
    for i, name in enumerate(SLIDERS):
        style = "\x1b[7m" if i == focus else ""
        filled = volume[name] // STEP
        bar = "=" * filled + "O" + "-" * (20 - filled)
        write(f"{style}{name:9}{bar} {volume[name]:3}%\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


def change(name, number):
    volume[name] = max(0, min(100, number))


def on_action(action):
    step = STEP if action.name == "increment" else -STEP
    change(action.key, volume[action.key] + step)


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


client = Client("mixer", write, on_action=on_action)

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
        name = SLIDERS[focus]
        if data in ("\x1b[C", "\x1b[A"):  # Right and Up
            change(name, volume[name] + STEP)
        elif data in ("\x1b[D", "\x1b[B"):  # Left and Down
            change(name, volume[name] - STEP)
        elif data in ("\x1b[H", "\x1b[1~"):  # Home
            change(name, 0)
        elif data in ("\x1b[F", "\x1b[4~"):  # End
            change(name, 100)
        elif data == "\t":
            focus = (focus + 1) % len(SLIDERS)
        elif data == "\x1b[Z":  # Shift+Tab
            focus = (focus - 1) % len(SLIDERS)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
