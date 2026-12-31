import sys

from osc508 import Bounds, Client, Element, Tree

DAYS = [
    ("Monday", 40),
    ("Tuesday", 62),
    ("Wednesday", 55),
    ("Thursday", 84),
    ("Friday", 71),
    ("Saturday", 23),
    ("Sunday", 12),
]
SUMMARY = "Most on Thursday, 84. Fewest on Sunday, 12."
TREND = "Response time, down from 180 to 95 ms over the week"
WIDTH = 30

# Everything that the user can move to: the summary, the bars and the small chart below.
STOPS = ["summary", *(day for day, _ in DAYS), "trend"]
focus = 0


# Describes the screen to screen readers. Runs after every frame.
def describe():
    bars = [
        Element(
            "listitem",
            key=day,
            label=f"{day}, {visitors}",
            pos=i + 1,
            size=len(DAYS),
            bounds=Bounds(0, i + 2, WIDTH, 1),
        )
        for i, (day, visitors) in enumerate(DAYS)
    ]
    children = [
        Element(
            "figure",
            key="chart",
            label="Visitors this week",
            bounds=Bounds(0, 0, len(SUMMARY), len(DAYS) + 2),
            children=[
                Element(
                    "text",
                    key="summary",
                    label=SUMMARY,
                    bounds=Bounds(0, 1, len(SUMMARY), 1),
                ),
                Element("list", key="bars", children=bars),
            ],
        ),
        Element(
            "image",
            key="trend",
            label=TREND,
            bounds=Bounds(0, len(DAYS) + 3, WIDTH, 1),
        ),
    ]
    return Tree(
        Element("region", key="root", label="Website statistics", children=children),
        focus=STOPS[focus],
    )


def draw():
    write("\x1b[H\x1b[J")
    write("Visitors this week\r\n")
    draw_line("summary", SUMMARY)
    for day, visitors in DAYS:
        draw_line(day, f"{day[:3]}  {'#' * (visitors // 4):22}{visitors:3}")
    write("\r\n")
    draw_line("trend", "Response time  █▇▇▅▄▂▂  95 ms")
    if client.wanted:
        client.publish(describe())


def draw_line(key, text):
    write(f"\x1b[7m{text}\x1b[0m\r\n" if key == STOPS[focus] else f"{text}\r\n")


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


client = Client("statistics", write)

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
            focus = max(focus - 1, 0)
        elif data == "\x1b[B":  # Down
            focus = min(focus + 1, len(STOPS) - 1)
        elif data == "\x1b[H":  # Home
            focus = 0
        elif data == "\x1b[F":  # End
            focus = len(STOPS) - 1
finally:
    client.close(timeout=0)
    while not client.drained:
        client.feed(read())
    write("\x1b[?25h\x1b[?1049l")
    restore()
