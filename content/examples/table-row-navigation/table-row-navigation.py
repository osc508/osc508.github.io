import sys

from osc508 import Bounds, Client, Element, Tree

COLUMNS = ["Name", "PID", "CPU", "Memory"]
PROCESSES = [
    ("node", "4812", "38.2%", "512 MB"),
    ("postgres", "917", "12.5%", "264 MB"),
    ("redis-server", "933", "4.1%", "38 MB"),
    ("nginx", "1204", "2.7%", "19 MB"),
    ("python3", "5530", "1.9%", "141 MB"),
    ("sshd", "702", "0.3%", "8 MB"),
    ("cron", "688", "0.1%", "3 MB"),
    ("bash", "5127", "0.0%", "6 MB"),
]
ROWS = 5  # how many processes fit on the screen

current = 0
top = 0  # the first process on the screen


# Describes the screen to screen readers. Runs after every frame.
def describe():
    headers = [
        Element("columnheader", key=column, label=column, row=0, col=col)
        for col, column in enumerate(COLUMNS)
    ]
    rows = [Element("row", key="headers", row=0, children=headers)]
    for i in range(top, top + ROWS):  # only the processes on the screen
        name, pid, cpu, memory = PROCESSES[i]
        cells = [
            Element(
                "rowheader" if col == 0 else "gridcell",
                key=f"{pid} {COLUMNS[col]}",
                label=text,
                row=i + 1,
                col=col,
            )
            for col, text in enumerate(PROCESSES[i])
        ]
        rows.append(
            Element(
                "row",
                key=pid,
                label=name,
                description=f"PID {pid}, CPU {cpu}, memory {memory}",
                selected=i == current,
                pos=i + 1,
                size=len(PROCESSES),
                row=i + 1,
                actions=["click"],
                bounds=Bounds(0, i - top + 2, 42, 1),
                children=cells,
            )
        )
    grid = Element(
        "grid",
        key="processes",
        label="Processes",
        rows=len(PROCESSES) + 1,  # with the headers
        cols=len(COLUMNS),
        children=rows,
    )
    return Tree(
        Element("group", key="root", label="Process viewer", children=[grid]),
        focus=PROCESSES[current][1],
    )


def draw():
    write("\x1b[H\x1b[J┌─ Processes ────────────────────────────┐\r\n")
    write(line(" ", COLUMNS))
    for i in range(top, top + ROWS):
        write(line(">" if i == current else " ", PROCESSES[i]))
    write("└────────────────────────────────────────┘\r\n")
    if client.wanted:
        client.publish(describe())


def line(marker, cells):
    name, pid, cpu, memory = cells
    return f"│ {marker} {name:<14}{pid:>6}{cpu:>7}{memory:>8}  │\r\n"


def move(to):
    global current, top
    current = max(0, min(to, len(PROCESSES) - 1))
    top = max(current - ROWS + 1, min(top, current))  # scrolls it into view


def on_action(action):
    move([process[1] for process in PROCESSES].index(action.key))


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


client = Client("processes", write, on_action=on_action)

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
        if data == "\x1b[A":  # Up
            move(current - 1)
        elif data == "\x1b[B":  # Down
            move(current + 1)
        elif data == "\x1b[H":  # Home
            move(0)
        elif data == "\x1b[F":  # End
            move(len(PROCESSES) - 1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
