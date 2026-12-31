import subprocess
import sys
import time
import tty
from typing import Any, Callable

from osc508 import Bounds, Client, Element, Selection, Tree, split_text


def publish(client: Client, draw: Callable[[], object], log: Callable[[Exception], object]) -> None:
    # #publish
    draw()

    if client.wanted:
        files = Element(
            "listbox",
            key="files",
            label="Files",
            children=[
                Element("option", key="file:main.py", label="main.py, modified", selected=True),
            ],
        )
        error = client.publish(Tree(files, focus="file:main.py"))
        if error:
            log(error)
    # #end


def suspend(client: Client, editor: str, path: str) -> None:
    # #suspend
    client.suspend()
    subprocess.run([editor, path])
    client.resume()
    # #end


def whole(app: Any, terminal: Any, log: Callable[[Exception], object]) -> None:
    # #type.client
    client = Client("myapp", terminal.write, on_demand=app.redraw, on_action=app.act)
    client.start()

    def on_input(data: str) -> None:
        if not client.feed(data):
            app.handle_keys(data)

    def after_draw() -> None:
        if client.wanted:
            error = client.publish(app.tree())
            if error:
                log(error)

    app.run(on_input, after_draw)
    client.close()
    # #end


def new(app: Any) -> Client:
    # #new
    def write(data: str) -> None:
        sys.stdout.write(data)
        sys.stdout.flush()

    client = Client("myapp", write, on_demand=app.redraw, on_action=app.act)
    client.start()
    # #end
    return client


def start(client: Client) -> None:
    # #start
    tty.setraw(sys.stdin)
    client.start()
    # #end


def feed(client: Client, data: str, handle_keys: Callable[[str], object]) -> None:
    # #feed
    if not client.feed(data):
        handle_keys(data)
    # #end


def wanted(client: Client, tree: Callable[[], Tree], log: Callable[[Exception], object]) -> None:
    # #wanted
    if client.wanted:
        error = client.publish(tree())
        if error:
            log(error)
    # #end


def clear(client: Client, draw_chart: Callable[[], object]) -> None:
    # #clear
    draw_chart()
    client.clear()
    # #end


def announce(client: Client, copy_selection: Callable[[], object]) -> None:
    # #announce
    copy_selection()
    client.announce("Copied to clipboard")
    # #end


def resume(client: Client, open_editor: Callable[[], object], draw: Callable[[], object]) -> None:
    # #resume
    client.suspend()
    open_editor()
    tty.setraw(sys.stdin)
    client.resume()
    draw()
    # #end


def close(client: Client, restore_terminal: Callable[[], object]) -> None:
    # #close
    client.close()
    restore_terminal()
    # #end


def drained(client: Client, read_input: Callable[[float], str]) -> None:
    # #drained
    client.close(timeout=0)
    deadline = time.monotonic() + 1
    while not client.drained and time.monotonic() < deadline:
        client.feed(read_input(0.1))  # waits for up to 0.1 seconds
    # #end


def element() -> Element:
    # #type.element
    file = Element(
        "option",
        key="file:main.py",
        label="main.py, modified",
        selected=True,
        pos=212,
        size=5000,
        actions=["focus", "click"],
        bounds=Bounds(col=0, row=4, cols=80, rows=1),
    )
    # #end
    return file


def connect_list(field: Element, results: Element, selected: str, pressed_arrow: bool) -> Tree:
    # #connect-list
    focus = field.connect_list(results, selected, at_item=pressed_arrow)
    tree = Tree(Element("group", children=[field, results]), focus=focus)
    # #end
    return tree


def split(client: Client, answer: str) -> None:
    # #split-text
    for part in split_text(answer):
        client.announce(part)
    # #end


def caret(text: str, cursor: int) -> Element:
    # #caret
    field = Element("textbox", key="search", label="Search", value=text, selection=Selection.caret(cursor))
    # #end
    return field
