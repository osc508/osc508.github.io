package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var files = []string{"README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"}

var (
	client  *osc508.Client
	checked = map[string]bool{"package.json": true}
	current int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	listbox := &osc508.Element{Key: "files", Role: osc508.RoleListbox, Label: "Files to commit"}
	for i, file := range files {
		listbox.Children = append(listbox.Children, &osc508.Element{
			Key:      file,
			Role:     osc508.RoleOption,
			Label:    file,                          // without the brackets around the x
			Selected: osc508.StateOf(i == current),  // the option that the user is on
			Checked:  osc508.StateOf(checked[file]), // whether its box is ticked
			Pos:      i + 1,
			Size:     len(files),
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: 0, Row: i + 1, Cols: len(file) + 6, Rows: 1},
		})
	}
	return osc508.Tree{Root: listbox, Focus: files[current]}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JFiles to commit\r\n")
	for i, file := range files {
		marker, mark := " ", " "
		if i == current {
			marker = ">"
		}
		if checked[file] {
			mark = "x"
		}
		fmt.Printf("%s [%s] %s\r\n", marker, mark, file)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func toggle(file string) {
	checked[file] = !checked[file]
}

func onKey(key string) {
	switch key {
	case " ":
		toggle(files[current])
	case "\x1b[A": // Up
		current = max(current-1, 0)
	case "\x1b[B": // Down
		current = min(current+1, len(files)-1)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "files",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { toggle(action.Key) } },
	})

	terminal, err := term.MakeRaw(int(os.Stdin.Fd()))
	if err != nil {
		panic(err)
	}
	defer term.Restore(int(os.Stdin.Fd()), terminal)
	fmt.Print("\x1b[?1049h\x1b[?25l") // the alternate screen, without a cursor
	defer fmt.Print("\x1b[?25h\x1b[?1049l")
	client.Start()
	defer client.Close()

	go func() {
		buffer := make([]byte, 4096)
		for {
			n, err := os.Stdin.Read(buffer)
			if err != nil {
				return
			}
			if client.Feed(buffer[:n]) {
				continue // a message from the terminal
			}
			key := string(buffer[:n])
			if key == "\x03" { // Ctrl+C
				events <- func() { running = false }
			} else {
				events <- func() { onKey(key) }
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
