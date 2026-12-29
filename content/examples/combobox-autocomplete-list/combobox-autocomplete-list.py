import sys

from osc508 import Bounds, Client, Element, Selection, Tree

FILES = [
    "app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
    "package.json", "README.md", "tsconfig.json",
]

text = ""
caret = 0
is_open = False
current = 0  # the option that Enter chooses
in_list = False  # whether the user has moved to it with the arrow keys


# Describes the screen to screen readers. Runs after every frame.
def describe():
    shown = options()
    active = shown[current] if shown else None

    combobox = Element(
        "combobox",
        key="file",
        label="File",
        value=text,
        selection=Selection(caret, caret),
        expanded=bool(shown),
        controls=["options"] if shown else [],
        active_descendant=active,
        bounds=Bounds(6, 0, 20, 1),
    )
    children = [combobox, Element("status", key="status", value=status())]
    if shown:
        listbox = Element("listbox", key="options", label="File")
        listbox.children = [
            Element(
                "option",
                key=file,
                label=file,
                selected=file == active,
                pos=i + 1,
                size=len(shown),
                actions=["click"],
                bounds=Bounds(0, i + 2, 27, 1),
            )
            for i, file in enumerate(shown)
        ]
        children.append(listbox)

    return Tree(
        Element("group", key="root", label="File finder", children=children),
        focus=active if in_list else "file",
    )


def options():
    if not is_open:
        return []
    return [file for file in FILES if file.lower().startswith(text.lower())]


def status():
    count = len(options())
    if not is_open:
        return ""
    return "No matches" if count == 0 else "1 match" if count == 1 else f"{count} matches"


def draw():
    lines = [f"File: {text}", status()]
    for i, file in enumerate(options()):
        lines.append(f"\x1b[7m> {file}\x1b[0m" if i == current else f"  {file}")
    write("\x1b[H\x1b[J" + "\r\n".join(lines) + f"\x1b[1;{7 + caret}H")
    if client.wanted:
        client.publish(describe())


def choose(file):
    global text, caret, is_open, in_list
    text, caret, is_open, in_list = file, len(file), False, False


def move(step):
    global is_open, current, in_list
    if not options():
        is_open = True
        current = -1 if step == 1 else 0
    if options():
        current = (current + step) % len(options())
        in_list = True


def edit(new_text, new_caret):
    global text, caret, is_open, current
    text, caret, is_open, current = new_text, new_caret, new_text != "", 0


def press(key):
    global caret, is_open, in_list
    if key == "\x1b[B":  # Down
        return move(1)
    if key == "\x1b[A":  # Up
        return move(-1)

    in_list = False  # every other key goes back to the field
    if key == "\r" and options():  # Enter
        choose(options()[current])
    elif key == "\x1b":  # Escape
        if options():
            is_open = False
        else:
            edit("", 0)
    elif key == "\x1b[D":  # Left
        caret = max(caret - 1, 0)
    elif key == "\x1b[C":  # Right
        caret = min(caret + 1, len(text))
    elif key == "\x7f" and caret > 0:  # Backspace
        edit(text[: caret - 1] + text[caret:], caret - 1)
    elif " " <= key <= "~" and len(key) == 1:
        edit(text[:caret] + key + text[caret:], caret + 1)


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


client = Client("file", write, on_action=lambda action: choose(action.key))

restore = raw_mode()
write("\x1b[?1049h")  # the alternate screen
client.start()
try:
    while True:
        draw()
        data = read()
        if client.feed(data):
            continue  # a message from the terminal
        if "\x03" in data:  # Ctrl+C
            break
        for key in [data] if data.startswith("\x1b") else data:
            press(key)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?1049l")
    restore()
