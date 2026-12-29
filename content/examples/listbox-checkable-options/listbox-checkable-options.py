import sys

from osc508 import Bounds, Client, Element, Tree

FILES = ["README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"]

checked = {"package.json"}
current = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    options = [
        Element(
            "option",
            key=file,
            label=file,  # without the brackets around the x
            selected=i == current,  # the option that the user is on
            checked=file in checked,  # whether its box is ticked
            pos=i + 1,
            size=len(FILES),
            actions=["click"],
            bounds=Bounds(0, i + 1, len(file) + 6, 1),
        )
        for i, file in enumerate(FILES)
    ]
    return Tree(
        Element("listbox", key="files", label="Files to commit", children=options),
        focus=FILES[current],
    )


def draw():
    write("\x1b[H\x1b[JFiles to commit\r\n")
    for i, file in enumerate(FILES):
        marker = ">" if i == current else " "
        mark = "x" if file in checked else " "
        write(f"{marker} [{mark}] {file}\r\n")
    if client.wanted:
        client.publish(describe())


def toggle(file):
    checked.symmetric_difference_update([file])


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


client = Client("files", write, on_action=lambda action: toggle(action.key))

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
        if data == " ":
            toggle(FILES[current])
        elif data == "\x1b[A":  # Up
            current = max(current - 1, 0)
        elif data == "\x1b[B":  # Down
            current = min(current + 1, len(FILES) - 1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
