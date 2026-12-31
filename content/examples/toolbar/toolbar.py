import sys

from osc508 import Bounds, Client, Element, Tree

BUTTONS = ["Done", "Move up", "Move down"]

tasks = ["Water the plants", "Call Sam", "Book a train"]
done = {"Call Sam"}
task = 0  # the current one in the list
button = 0  # the one in the toolbar that Tab goes to
in_toolbar = False


# Describes the screen to screen readers. Runs after every frame.
def describe():
    buttons = []
    col = 0
    for label in BUTTONS:
        cols = len(label) + 4
        buttons.append(
            Element(
                "button",
                key=label,
                label=label,
                pressed=tasks[task] in done if label == "Done" else None,
                disabled=not is_enabled(label),
                actions=["click"] if is_enabled(label) else [],
                bounds=Bounds(col, 0, cols, 1),
            )
        )
        col += cols + 1
    options = [
        Element(
            "option",
            key=label,
            label=label,
            selected=i == task,
            checked=label in done,
            pos=i + 1,
            size=len(tasks),
            actions=["click"],
            bounds=Bounds(0, i + 2, len(label) + 6, 1),
        )
        for i, label in enumerate(tasks)
    ]
    children = [
        Element("toolbar", key="toolbar", label="Task", children=buttons),
        Element("listbox", key="tasks", label="Tasks", children=options),
    ]
    return Tree(
        Element("group", key="root", label="To do", children=children),
        focus=BUTTONS[button] if in_toolbar else tasks[task],
    )


def draw():
    write("\x1b[H\x1b[J")
    for i, label in enumerate(BUTTONS):
        colour = "" if is_enabled(label) else "\x1b[2m"
        highlight = "\x1b[7m" if in_toolbar and i == button else ""
        mark = "*" if label == "Done" and tasks[task] in done else " "
        write(f"{colour}{highlight}[{mark}{label}{mark}]\x1b[0m ")
    write("\r\n\r\n")
    for i, label in enumerate(tasks):
        highlight = "\x1b[7m" if not in_toolbar and i == task else ""
        marker = ">" if i == task else " "
        write(f"{highlight}{marker} [{'x' if label in done else ' '}] {label}\x1b[0m\r\n")
    if client.wanted:
        client.publish(describe())


# The first task can't move up, and the last one can't move down.
def is_enabled(label):
    if label == "Move up":
        return task > 0
    if label == "Move down":
        return task < len(tasks) - 1
    return True


def press(label):
    global task
    if not is_enabled(label):
        return
    if label == "Done":
        done.symmetric_difference_update([tasks[task]])
    else:
        name = tasks.pop(task)
        task += -1 if label == "Move up" else 1
        tasks.insert(task, name)
        # The focus is still on the button, so nothing else says where the task went.
        client.announce(f"{name}, {task + 1} of {len(tasks)}")


def on_key(key):
    global task, button, in_toolbar
    if key in ("\t", "\x1b[Z"):  # Tab and Shift+Tab
        in_toolbar = not in_toolbar
    elif in_toolbar:
        if key in (" ", "\r"):
            press(BUTTONS[button])
        elif key == "\x1b[D":  # Left
            button = max(button - 1, 0)
        elif key == "\x1b[C":  # Right
            button = min(button + 1, len(BUTTONS) - 1)
        elif key in ("\x1b[H", "\x1b[1~"):  # Home
            button = 0
        elif key in ("\x1b[F", "\x1b[4~"):  # End
            button = len(BUTTONS) - 1
    elif key == "\x1b[A":  # Up
        task = max(task - 1, 0)
    elif key == "\x1b[B":  # Down
        task = min(task + 1, len(tasks) - 1)


def on_action(action):
    global task, in_toolbar
    if action.key in tasks:
        task = tasks.index(action.key)
        in_toolbar = False
    else:
        press(action.key)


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


client = Client("tasks", write, on_action=on_action)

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
        on_key(data)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
