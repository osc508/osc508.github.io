import os
import sys
import termios
import tty

from osc508 import Bounds, Client, Element, Selection, Tree

NOTE = """Boil the potatoes in the stock.
Fry the leeks in butter.
Add the leeks to the stock.
Serve with bread."""
NOTE_WIDTH, NOTE_ROWS = 56, 5
FIELDS = {"find": "Find", "replacement": "Replace with"}
FIELD_WIDTH = 30
BUTTONS = {"next": "Find Next", "replace": "Replace", "close": "Close"}
BUTTON_COLS = {"next": 13, "replace": 27, "close": 39}
TAB_ORDER = [*FIELDS, *BUTTONS, "note"]  # while the dialog is open

opened = False
focus = "note"
values = {"note": NOTE, "find": "", "replacement": ""}
selections = dict.fromkeys(values, (0, 0))  # the caret is the second number
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    # The note is always here, also while the dialog is open.
    children = [
        Element(
            "textbox",
            key="note",
            label="Note",
            multiline=True,
            value=values["note"],
            selection=Selection(*selections["note"]),
            actions=["focus"],
            bounds=Bounds(0, 0, NOTE_WIDTH, NOTE_ROWS),
        )
    ]
    if opened:
        children.append(
            Element(
                "dialog",
                key="dialog",
                label="Find and Replace",
                actions=["dismiss"],
                bounds=Bounds(0, 6, 56, 6),
                children=[
                    *[field(key, 7 + i) for i, key in enumerate(FIELDS)],
                    Element("status", key="status", value=status),
                    *[button(key) for key in BUTTONS],
                ],
            )
        )
    return Tree(
        Element("group", key="root", label="Notes", children=children),
        focus=focus,
    )


def field(key, row):
    return Element(
        "textbox",
        key=key,
        label=FIELDS[key],
        value=values[key],
        selection=Selection(*selections[key]) if key == focus else None,
        actions=["focus"],
        bounds=Bounds(16, row, FIELD_WIDTH, 1),
    )


def button(key):
    return Element(
        "button",
        key=key,
        label=BUTTONS[key],
        actions=["click"],
        bounds=Bounds(BUTTON_COLS[key], 10, len(BUTTONS[key]) + 4, 1),
    )


def draw():
    note = values["note"]
    start, end = sorted(selections["note"])
    note = f"{note[:start]}\x1b[7m{note[start:end]}\x1b[0m{note[end:]}"
    write("\x1b[?25l\x1b[H\x1b[J" + note.replace("\n", "\r\n"))
    if opened:
        draw_at(0, 6, "┌─ Find and Replace " + "─" * 35 + "┐")
        for row in range(7, 11):
            draw_at(0, row, "│" + " " * 54 + "│")
        draw_at(0, 11, "└" + "─" * 54 + "┘")
        for i, (key, label) in enumerate(FIELDS.items()):
            draw_at(2, 7 + i, f"{label + ':':>13}")
            draw_at(16, 7 + i, f"\x1b[4m{values[key]:<{FIELD_WIDTH}}\x1b[0m")
        draw_at(2, 9, status)
        for key, label in BUTTONS.items():
            style = "\x1b[7m" if key == focus else ""
            draw_at(BUTTON_COLS[key], 10, f"{style}[ {label} ]\x1b[0m")
    else:
        draw_at(0, 6, "Ctrl+F: Find and Replace")
    if focus in values:
        caret = selections[focus][1]
        if focus == "note":
            row, col = position(caret)
        else:
            row, col = 7 + TAB_ORDER.index(focus), 16 + caret
        draw_at(col, row, "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


# The row and column of a place in the note.
def position(offset):
    before = values["note"][:offset].split("\n")
    return len(before) - 1, len(before[-1])


def move_to(key):
    global focus
    focus = key


def click(key):
    global opened, status
    if key == "next":
        status = find_next()
    elif key == "replace":
        start, end = sorted(selections["note"])
        found = values["note"][start:end]
        if found and found == values["find"]:
            replace_selection("note", values["replacement"])
            status = "Replaced. " + find_next()
        else:
            status = find_next()
    elif key == "close":
        opened = False
        move_to("note")


# Selects the next match in the note, and returns what to say about it.
def find_next():
    note, text = values["note"], values["find"]
    start = note.find(text, max(selections["note"]))
    if start < 0:
        start = note.find(text)  # from the top again
    if not text or start < 0:
        return "No matches"
    selections["note"] = (start, start + len(text))
    row, _ = position(start)
    return f"Line {row + 1}: {note.splitlines()[row]}"


def replace_selection(key, text):
    start, end = sorted(selections[key])
    values[key] = values[key][:start] + text + values[key][end:]
    selections[key] = (start + len(text),) * 2


def press(key):
    global opened, status
    if key == "\x06":  # Ctrl+F
        opened = True
        status = ""
        move_to("find")
    elif opened and key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        step = 1 if key == "\t" else -1
        i = TAB_ORDER.index(focus) + step
        move_to(TAB_ORDER[i % len(TAB_ORDER)])
    elif focus == "note":
        edit(key)
    elif key == "\x1b":  # Escape
        click("close")
    elif focus in FIELDS:
        if key == "\r":  # Enter
            click("next")
        else:
            edit(key)
    elif key in (" ", "\r"):  # Space and Enter
        click(focus)


# Handles a key in the note or in a field.
def edit(key):
    text = values[focus]
    caret = selections[focus][1]
    if key == "\x1b[D":  # Left
        selections[focus] = (max(caret - 1, 0),) * 2
    elif key == "\x1b[C":  # Right
        selections[focus] = (min(caret + 1, len(text)),) * 2
    elif key in ("\x1b[A", "\x1b[B") and focus == "note":  # Up and Down
        lines = text.split("\n")
        row, col = position(caret)
        row += 1 if key == "\x1b[B" else -1
        if 0 <= row < len(lines):
            before = sum(len(line) + 1 for line in lines[:row])
            selections[focus] = (before + min(col, len(lines[row])),) * 2
    elif key == "\x7f":  # Backspace
        start, end = sorted(selections[focus])
        if start == end:
            selections[focus] = (max(start - 1, 0), end)
        replace_selection(focus, "")
    elif key == "\r":  # Enter
        if text.count("\n") < NOTE_ROWS - 1:
            replace_selection(focus, "\n")
    elif len(key) == 1 and " " <= key <= "~":
        width = NOTE_WIDTH if focus == "note" else FIELD_WIDTH
        line = text.split("\n")[text.count("\n", 0, caret)]
        if len(line) < width - 1:
            replace_selection(focus, key)


def on_action(action):
    if action.name == "dismiss":
        click("close")
    elif action.name == "focus":
        move_to(action.key)
    else:
        click(action.key)


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("notes", write, on_action=on_action)

terminal = termios.tcgetattr(0)
tty.setraw(0)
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
    write("\x1b[?25h\x1b[?1049l")
    termios.tcsetattr(0, termios.TCSADRAIN, terminal)
