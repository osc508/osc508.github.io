import sys

from osc508 import Bounds, Client, Element, Tree

OPTIONS = ["Typical", "Minimal", "Custom"]

checked = 0
on_button = False  # or else the focus is on the checked option
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    radios = [
        Element(
            "radio",
            key=option,
            label=option,  # without the brackets around the *
            checked=i == checked,
            pos=i + 1,
            size=len(OPTIONS),
            actions=["click"],
            bounds=Bounds(0, i + 1, len(option) + 4, 1),
        )
        for i, option in enumerate(OPTIONS)
    ]
    children = [
        Element("radiogroup", key="type", label="Install type", children=radios),
        Element(
            "button",
            key="next",
            label="Next",
            actions=["click"],
            bounds=Bounds(0, 5, 8, 1),
        ),
        Element("status", key="status", value=status),
    ]
    return Tree(
        Element("group", key="root", label="Installer", children=children),
        focus="next" if on_button else OPTIONS[checked],
    )


def draw():
    write("\x1b[H\x1b[JInstall type\r\n")
    for i, option in enumerate(OPTIONS):
        style = "\x1b[7m" if i == checked and not on_button else ""
        mark = "*" if i == checked else " "
        write(f"{style}({mark}) {option}\x1b[0m\r\n")
    style = "\x1b[7m" if on_button else ""
    write(f"\r\n{style}[ Next ]\x1b[0m\r\n\r\n{status}")
    row = 6 if on_button else checked + 2
    write(f"\x1b[{row};2H")  # the hidden cursor follows the focus
    if client.wanted:
        client.publish(describe())


def check(i):
    global checked, on_button, status
    checked = i
    on_button = False
    status = ""


def go_on():
    global status
    # A real program would go to the next step.
    status = f"Chosen: {OPTIONS[checked]}"


# Space does nothing on an option, because the one with the focus is always checked.
def press(key):
    global on_button
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        on_button = not on_button
    elif on_button:
        if key in (" ", "\r"):  # Space and Enter
            go_on()
    elif key in ("\x1b[A", "\x1b[D"):  # Up and Left
        check((checked - 1) % len(OPTIONS))
    elif key in ("\x1b[B", "\x1b[C"):  # Down and Right
        check((checked + 1) % len(OPTIONS))


def on_action(action):
    if action.key == "next":
        go_on()
    else:
        check(OPTIONS.index(action.key))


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


client = Client("installer", write, on_action=on_action)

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
        press(data)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
