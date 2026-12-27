import os
import sys
import termios
import tty

from osc508 import Bounds, Client, Element, Selection, Tree

FIELDS = {
    "street": "Street",
    "city": "City",
    "state": "State",
    "zip": "Zip",
    "instructions": "Special instructions",
}
BUTTONS = {"verify": "Verify Address", "add": "Add", "cancel": "Cancel"}
BUTTON_COLS = {"verify": 19, "add": 38, "cancel": 46}
TAB_ORDER = [*FIELDS, *BUTTONS]
HINT = [
    "For example, gate code or other information",
    "to help the driver find you",
]
WIDTH = 30  # of a field

address = "No delivery address"
opened = False
focus = "open"
values = dict.fromkeys(FIELDS, "")
caret = 0  # in the field that has the focus
status = ""


# Describes the screen to screen readers. Runs after every frame.
def describe():
    if opened:
        # Only the dialog, and not what's behind it.
        children = [
            Element(
                "dialog",
                key="dialog",
                label="Add Delivery Address",
                actions=["dismiss"],
                bounds=Bounds(2, 4, 56, 11),
                children=[
                    *[field(key, 5 + i) for i, key in enumerate(FIELDS)],
                    Element(
                        "text",
                        key="hint",
                        label=" ".join(HINT),
                        bounds=Bounds(13, 10, 43, 2),
                    ),
                    Element("status", key="status", value=status),
                    *[
                        button(key, label, BUTTON_COLS[key], 13)
                        for key, label in BUTTONS.items()
                    ],
                ],
            )
        ]
    else:
        bounds = Bounds(0, 0, len(address), 1)
        children = [
            Element("text", key="address", label=address, bounds=bounds),
            button("open", "Add Delivery Address", 0, 2),
        ]
    return Tree(
        Element("group", key="root", label="Checkout", children=children),
        focus=focus,
    )


def field(key, row):
    return Element(
        "textbox",
        key=key,
        label=FIELDS[key],
        described_by=["hint"] if key == "instructions" else [],
        value=values[key],
        selection=Selection(caret, caret) if key == focus else None,
        actions=["focus"],
        bounds=Bounds(26, row, WIDTH, 1),
    )


def button(key, label, col, row):
    bounds = Bounds(col, row, len(label) + 4, 1)
    return Element(
        "button", key=key, label=label, actions=["click"], bounds=bounds
    )


def draw():
    write(f"\x1b[?25l\x1b[H\x1b[J{address}")
    draw_button("open", "Add Delivery Address", 0, 2)
    if opened:
        draw_at(2, 4, "┌─ Add Delivery Address " + "─" * 31 + "┐")
        for row in range(5, 14):
            draw_at(2, row, "│" + " " * 54 + "│")
        draw_at(2, 14, "└" + "─" * 54 + "┘")
        for i, (key, label) in enumerate(FIELDS.items()):
            draw_at(4, 5 + i, f"{label + ':':>21}")
            draw_at(26, 5 + i, f"\x1b[4m{values[key]:<{WIDTH}}\x1b[0m")
        draw_at(13, 10, HINT[0])
        draw_at(13, 11, HINT[1])
        draw_at(26, 12, status)
        for key, label in BUTTONS.items():
            draw_button(key, label, BUTTON_COLS[key], 13)
        if focus in FIELDS:
            row = 5 + TAB_ORDER.index(focus)
            draw_at(26 + caret, row, "\x1b[?25h")  # shows the cursor
    if client.wanted:
        client.publish(describe())


def draw_button(key, label, col, row):
    style = "\x1b[7m" if key == focus else ""
    draw_at(col, row, f"{style}[ {label} ]\x1b[0m")


def draw_at(col, row, text):
    write(f"\x1b[{row + 1};{col + 1}H{text}")


def move_to(key):
    global focus, caret
    focus = key
    caret = len(values.get(key, ""))


def click(key):
    global address, opened, values, status
    if key == "verify":
        # A real program would look the address up.
        needed = ["street", "city", "state", "zip"]
        complete = all(values[key] for key in needed)
        status = "Address verified" if complete else "Address incomplete"
    elif key == "open":
        opened = True
        values = dict.fromkeys(FIELDS, "")
        status = ""
        move_to("street")
    elif key in BUTTONS:
        if key == "add":
            street, city = values["street"], values["city"]
            address = f"Delivery address: {street}, {city}"
        opened = False
        move_to("open")  # back to the button that opened the dialog


def edit(text, new_caret):
    global caret, status
    values[focus], caret, status = text, new_caret, ""


def press(key):
    global caret
    if opened and key == "\x1b":  # Escape
        click("cancel")
    elif opened and key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        step = 1 if key == "\t" else -1
        i = TAB_ORDER.index(focus) + step
        move_to(TAB_ORDER[i % len(TAB_ORDER)])
    elif focus not in FIELDS:
        if key in (" ", "\r"):  # Space and Enter
            click(focus)
    else:
        text = values[focus]
        if key == "\x1b[D":  # Left
            caret = max(caret - 1, 0)
        elif key == "\x1b[C":  # Right
            caret = min(caret + 1, len(text))
        elif key == "\x7f" and caret > 0:  # Backspace
            edit(text[: caret - 1] + text[caret:], caret - 1)
        elif len(key) == 1 and " " <= key <= "~" and len(text) < WIDTH - 1:
            edit(text[:caret] + key + text[caret:], caret + 1)


def on_action(action):
    if action.name == "dismiss":
        click("cancel")
    elif action.name == "focus":
        move_to(action.key)
    else:
        click(action.key)


def write(data):
    sys.stdout.write(data)
    sys.stdout.flush()


def read():
    return os.read(0, 4096).decode(errors="replace")


client = Client("checkout", write, on_action=on_action)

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
