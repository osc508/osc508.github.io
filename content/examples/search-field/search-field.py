import sys

from osc508 import Bounds, Client, Element, Selection, Tree

NOTES = [
    "Book list",
    "Bread recipe",
    "Budget for May",
    "Garden plan",
    "Holiday packing list",
    "Meeting with Sam",
    "Packing for Oslo",
    "Piano practice",
]
COL = 8  # where the field starts
WIDTH = 24  # of the field

text = ""
caret = 0  # in the field
in_list = False  # whether the focus is in the list instead of the field
current = 0  # the note that the focus is on there
opened = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    shown = matches()
    children = [
        Element(
            "searchbox",
            key="search",
            label="Search",
            value=text,
            selection=None if in_list else Selection(caret, caret),
            controls=["notes"] if shown else [],
            actions=["focus"],
            bounds=Bounds(COL, 0, WIDTH, 1),
        ),
        Element("status", key="status", value=status()),
    ]
    if shown:
        options = [
            Element(
                "option",
                key=note,
                label=note,
                selected=in_list and i == current,
                pos=i + 1,
                size=len(shown),
                actions=["click"],
                bounds=Bounds(0, i + 3, COL + WIDTH, 1),
            )
            for i, note in enumerate(shown)
        ]
        children.append(Element("listbox", key="notes", label="Notes", children=options))
    return Tree(
        Element("group", key="root", label="Notebook", children=children),
        focus=shown[current] if in_list else "search",
    )


# The notes that have the text in their name.
def matches():
    return [note for note in NOTES if text.lower() in note.lower()]


def status():
    if opened:
        return f"Opened {opened}"
    count = len(matches())
    return "No notes" if count == 0 else "1 note" if count == 1 else f"{count} notes"


def draw():
    write(f"\x1b[H\x1b[JSearch: \x1b[4m{text:<{WIDTH}}\x1b[0m\r\n{status()}\r\n")
    for i, note in enumerate(matches()):
        is_current = in_list and i == current
        write(f"\r\n\x1b[7m> {note}\x1b[0m" if is_current else f"\r\n  {note}")
    # Leaves the cursor where the focus is.
    write(f"\x1b[{current + 4};1H" if in_list else f"\x1b[1;{COL + caret + 1}H")
    if client.wanted:
        client.publish(describe())


def edit(new_text, new_caret):
    global text, caret, current, opened
    if len(new_text) < WIDTH:
        text, caret, current, opened = new_text, new_caret, 0, ""


def press_in_list(key):
    global current, opened, in_list
    if key == "\x1b[A":  # Up
        current = max(current - 1, 0)
    elif key == "\x1b[B":  # Down
        current = min(current + 1, len(matches()) - 1)
    elif key == "\r":  # Enter
        opened = matches()[current]
    elif key in ("\t", "\x1b[Z", "\x1b", "/"):  # Tab, Shift+Tab, Escape
        in_list = False


def press_in_field(key):
    global in_list, caret
    if key in ("\t", "\x1b[Z", "\x1b[B"):  # Tab, Shift+Tab and Down
        in_list = bool(matches())
    elif key == "\x1b":  # Escape
        edit("", 0)
    elif key == "\x1b[D":  # Left
        caret = max(caret - 1, 0)
    elif key == "\x1b[C":  # Right
        caret = min(caret + 1, len(text))
    elif key == "\x7f" and caret > 0:  # Backspace
        edit(text[: caret - 1] + text[caret:], caret - 1)
    elif len(key) == 1 and " " <= key <= "~":
        edit(text[:caret] + key + text[caret:], caret + 1)


def on_action(action):
    global in_list, current, opened
    in_list = action.name == "click"
    if in_list:
        current = matches().index(action.key)
        opened = action.key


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


client = Client("notebook", write, on_action=on_action)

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
            if in_list:
                press_in_list(key)
            else:
                press_in_field(key)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?1049l")
    restore()
