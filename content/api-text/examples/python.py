import subprocess
from typing import Callable

from osc508 import Client, Element, Tree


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
