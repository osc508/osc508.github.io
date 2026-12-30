import sys

from osc508 import Bounds, Client, Element, Tree

SECTIONS = {
    "Appearance": ["Dark theme", "Compact rows"],
    "Editor": ["Word wrap", "Line numbers"],
    "Privacy": ["Crash reports", "Usage statistics"],
}

on = {"Word wrap"}  # the settings that are on, and the sections that are open
focus = "Appearance"


# What's on the screen: the headings, and the settings in open sections.
def rows():
    shown = []
    for section, settings in SECTIONS.items():
        shown += [section, *settings] if section in on else [section]
    return shown


# Describes the screen to screen readers. Runs after every frame.
def describe():
    children = []
    for section, settings in SECTIONS.items():
        is_open = section in on
        panel = f"{section} settings"
        button = Element(
            "button",
            key=section,
            label=section,  # without the arrow in front of it
            expanded=is_open,
            controls=[panel] if is_open else [],
            actions=["click", "collapse" if is_open else "expand"],
            bounds=Bounds(0, rows().index(section) + 1, len(section) + 2, 1),
        )
        heading = f"{section} heading"
        children.append(Element("heading", key=heading, level=1, children=[button]))
        if is_open:
            checkboxes = [describe_setting(setting) for setting in settings]
            children.append(
                Element("region", key=panel, label=section, children=checkboxes)
            )
    return Tree(
        Element("group", key="root", label="Settings", children=children),
        focus=focus,
    )


def describe_setting(setting):
    return Element(
        "checkbox",
        key=setting,
        label=setting,
        checked=setting in on,
        actions=["click"],
        bounds=Bounds(2, rows().index(setting) + 1, len(setting) + 4, 1),
    )


def draw():
    write("\x1b[H\x1b[JSettings\r\n")
    for row in rows():
        if row in SECTIONS:
            indent, mark = "", "▾" if row in on else "▸"
        else:
            indent, mark = "  ", "[x]" if row in on else "[ ]"
        style = "\x1b[7m" if row == focus else ""
        write(f"{indent}{style}{mark} {row}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


def move(step):
    global focus
    shown = rows()
    focus = shown[(shown.index(focus) + step) % len(shown)]


# Opens or closes a section, or changes a setting.
def toggle(key):
    on.symmetric_difference_update([key])


def on_action(action):
    global focus
    focus = action.key
    if action.name == "click":
        toggle(focus)
    elif action.name == "expand":
        on.add(focus)
    else:
        on.discard(focus)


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


client = Client("settings", write, on_action=on_action)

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
        if data == " " or (data == "\r" and focus in SECTIONS):  # Space and Enter
            toggle(focus)
        elif data == "\t":
            move(1)
        elif data == "\x1b[Z":  # Shift+Tab
            move(-1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
