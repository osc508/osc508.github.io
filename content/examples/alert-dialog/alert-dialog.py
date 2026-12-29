import sys

from osc508 import Bounds, Client, Element, Tree

commands = 42
opened = False
focus = "open"


# Describes the screen to screen readers. Runs after every frame.
def describe():
    if opened:
        # Only the dialog, and not what's behind it.
        children = [
            Element(
                "alertdialog",
                key="dialog",
                label="Clear history?",
                described_by=["message"],
                actions=["dismiss"],
                bounds=Bounds(2, 4, 30, 5),
                children=[
                    text("message", "You can't undo this.", 4, 5),
                    button("cancel", "Cancel", 4, 7),
                    button("clear", "Clear", 15, 7),
                ],
            )
        ]
    else:
        children = [
            text("count", f"{commands} commands", 0, 0),
            button("open", "Clear history", 0, 2),
        ]
    return Tree(
        Element("group", key="root", label="History", children=children),
        focus=focus,
    )


def text(key, label, col, row):
    bounds = Bounds(col, row, len(label), 1)
    return Element("text", key=key, label=label, bounds=bounds)


def button(key, label, col, row):
    bounds = Bounds(col, row, len(label) + 4, 1)
    return Element(
        "button", key=key, label=label, actions=["click"], bounds=bounds
    )


def draw():
    write(f"\x1b[H\x1b[J{commands} commands")
    draw_button("open", "Clear history", 0, 2)
    if opened:
        write("\x1b[5;3H┌─ Clear history? ───────────┐")
        write("\x1b[6;3H│ You can't undo this.       │")
        write("\x1b[7;3H│                            │")
        write("\x1b[8;3H│                            │")
        write("\x1b[9;3H└────────────────────────────┘")
        draw_button("cancel", "Cancel", 4, 7)
        draw_button("clear", "Clear", 15, 7)
    if client.wanted:
        client.publish(describe())


def draw_button(key, label, col, row):
    style = "\x1b[7m" if key == focus else ""
    write(f"\x1b[{row + 1};{col + 1}H{style}[ {label} ]\x1b[0m")


def press(key):
    global commands, opened, focus
    if key == "open":
        opened = True
        focus = "cancel"
    else:
        if key == "clear":
            commands = 0
        opened = False
        focus = "open"  # back to the button that opened the dialog


def on_action(action):
    press("cancel" if action.name == "dismiss" else action.key)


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


client = Client("history", write, on_action=on_action)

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
        if data in (" ", "\r"):  # Space and Enter
            press(focus)
        elif opened and data == "\x1b":  # Escape
            press("cancel")
        elif opened and data in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
            focus = "clear" if focus == "cancel" else "cancel"
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
