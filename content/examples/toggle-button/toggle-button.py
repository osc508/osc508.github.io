import sys

from osc508 import Bounds, Client, Element, Tree

STYLES = ["Bold", "Italic", "Underline"]

on = {"Bold"}
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    buttons = []
    col = 0
    for style in STYLES:
        width = len(style) + 4
        buttons.append(
            Element(
                "button",
                key=style,
                label=style,  # without the asterisks
                pressed=style in on,  # also when it's False
                actions=["click"],
                bounds=Bounds(col, 1, width, 1),
            )
        )
        col += width + 1
    return Tree(
        Element("group", key="formatting", label="Formatting", children=buttons),
        focus=STYLES[focus],
    )


def draw():
    write("\x1b[H\x1b[JFormatting\r\n")
    for i, style in enumerate(STYLES):
        colour = "\x1b[7m" if i == focus else ""
        mark = "*" if style in on else " "
        write(f"{colour}[{mark}{style}{mark}]\x1b[0m ")
    if client.wanted:
        client.publish(describe())


def toggle(style):
    on.symmetric_difference_update([style])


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


client = Client("formatting", write, on_action=lambda action: toggle(action.key))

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
            toggle(STYLES[focus])
        elif data == "\t":
            focus = (focus + 1) % len(STYLES)
        elif data == "\x1b[Z":  # Shift+Tab
            focus = (focus - 1) % len(STYLES)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
