import sys

from osc508 import Bounds, Client, Element, Tree

COLUMNS = ["Name", "Email", "City", "Orders"]
WIDTHS = [11, 18, 8, 6]
CUSTOMERS = [
    ("Ada Berg", "ada@example.com", "Oslo", "12"),
    ("Kim Lee", "kim@example.com", "Seoul", "3"),
    ("Noor Khan", "noor@example.com", "Lahore", "27"),
    ("Sam Cole", "sam@example.com", "Leeds", "8"),
    ("Tove Lind", "tove@example.com", "Umea", "1"),
]

row = 0  # the current cell, without counting the headers
col = 0


def key(row, col):
    return f"{CUSTOMERS[row][0]} {COLUMNS[col]}"


# Describes the screen to screen readers. Runs after every frame.
def describe():
    headers = [
        Element("columnheader", key=column, label=column, row=0, col=c)
        for c, column in enumerate(COLUMNS)
    ]
    rows = [Element("row", key="headers", row=0, children=headers)]
    for r, customer in enumerate(CUSTOMERS):
        cells = [
            Element(
                "rowheader" if c == 0 else "gridcell",
                key=key(r, c),
                label=text,
                selected=(r, c) == (row, col),
                row=r + 1,  # the headers are row 0
                col=c,
                actions=["click"],
                bounds=Bounds(2 + sum(WIDTHS[:c]), r + 2, WIDTHS[c], 1),
            )
            for c, text in enumerate(customer)
        ]
        rows.append(Element("row", key=customer[0], row=r + 1, children=cells))
    grid = Element(
        "grid",
        key="customers",
        label="Customers",
        rows=len(CUSTOMERS) + 1,  # with the headers
        cols=len(COLUMNS),
        children=rows,
    )
    return Tree(
        Element("group", key="root", label="Database viewer", children=[grid]),
        focus=key(row, col),
    )


def draw():
    write("\x1b[H\x1b[J┌─ Customers ─────────────────────────────────┐\r\n")
    write(line(COLUMNS, None))
    for r, customer in enumerate(CUSTOMERS):
        write(line(customer, col if r == row else None))
    write("└─────────────────────────────────────────────┘\r\n")
    if client.wanted:
        client.publish(describe())


def line(cells, current):
    texts = [f"{text:<{width}}" for text, width in zip(cells, WIDTHS)]
    if current is not None:
        texts[current] = f"\x1b[7m{texts[current]}\x1b[0m"
    return f"│ {''.join(texts)} │\r\n"


def move(to_row, to_col):
    global row, col
    row = max(0, min(to_row, len(CUSTOMERS) - 1))
    col = max(0, min(to_col, len(COLUMNS) - 1))


def on_action(action):
    for r in range(len(CUSTOMERS)):
        for c in range(len(COLUMNS)):
            if key(r, c) == action.key:
                move(r, c)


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


client = Client("customers", write, on_action=on_action)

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
            move(row - 1, col)
        elif data == "\x1b[B":  # Down
            move(row + 1, col)
        elif data == "\x1b[C":  # Right
            move(row, col + 1)
        elif data == "\x1b[D":  # Left
            move(row, col - 1)
        elif data == "\x1b[H":  # Home
            move(row, 0)
        elif data == "\x1b[F":  # End
            move(row, len(COLUMNS) - 1)
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
