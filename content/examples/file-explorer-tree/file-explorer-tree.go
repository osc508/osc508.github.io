package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

type file struct {
	name     string
	folder   int // the number of the folder it's in, or -1
	isFolder bool
	isOpen   bool
}

var files = []file{
	{name: "src", folder: -1, isFolder: true},
	{name: "components", folder: 0, isFolder: true},
	{name: "button.tsx", folder: 1},
	{name: "menu.tsx", folder: 1},
	{name: "app.ts", folder: 0},
	{name: "login.ts", folder: 0},
	{name: "tests", folder: -1, isFolder: true},
	{name: "login.test.ts", folder: 6},
	{name: "package.json", folder: -1},
	{name: "README.md", folder: -1},
}

var (
	client  *osc508.Client
	current int
	status  string
)

// The files and folders on the screen, which are the ones in open folders.
func rows() []int {
	var shown []int
	for i := range files {
		if isShown(i) {
			shown = append(shown, i)
		}
	}
	return shown
}

func isShown(i int) bool {
	folder := files[i].folder
	return folder == -1 || (files[folder].isOpen && isShown(folder))
}

func level(i int) int {
	if files[i].folder == -1 {
		return 1
	}
	return level(files[i].folder) + 1
}

// Describes what's in a folder. What's in an open folder goes inside its element.
func describeItems(folder int) []*osc508.Element {
	var items []*osc508.Element
	for i, f := range files {
		if f.folder != folder {
			continue
		}
		item := &osc508.Element{
			Key:      f.name,
			Role:     osc508.RoleTreeItem,
			Label:    f.name,
			Selected: osc508.StateOf(i == current),
			Level:    level(i),
			Pos:      len(items) + 1,
			Actions:  []osc508.ActionName{osc508.ActionClick},
			Bounds:   &osc508.Bounds{Col: 0, Row: slices.Index(rows(), i) + 1, Cols: 26, Rows: 1},
		}
		if f.isOpen {
			item.Expanded = osc508.True
			item.Actions = append(item.Actions, osc508.ActionCollapse)
			item.Children = describeItems(i)
		} else if f.isFolder {
			item.Expanded = osc508.False
			item.Actions = append(item.Actions, osc508.ActionExpand)
		}
		items = append(items, item)
	}
	for _, item := range items {
		item.Size = len(items)
	}
	return items
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "File explorer",
			Children: []*osc508.Element{
				{Key: "files", Role: osc508.RoleTree, Label: "Files", Children: describeItems(-1)},
				{Key: "status", Role: osc508.RoleStatus, Value: status},
			},
		},
		Focus: files[current].name,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J┌─ Files ────────────────┐\r\n")
	for _, i := range rows() {
		marker, icon := " ", " "
		if i == current {
			marker = ">"
		}
		if files[i].isOpen {
			icon = "-"
		} else if files[i].isFolder {
			icon = "+"
		}
		text := strings.Repeat("  ", level(i)-1) + icon + " " + files[i].name
		fmt.Printf("│ %s %-20s │\r\n", marker, text)
	}
	fmt.Print("└────────────────────────┘\r\n")
	fmt.Print(status)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func move(step int) {
	shown := rows()
	to := slices.Index(shown, current) + step
	current = shown[max(0, min(to, len(shown)-1))]
}

func right() {
	if files[current].isOpen {
		move(1) // to the first file in the folder
	} else if files[current].isFolder {
		files[current].isOpen = true
	}
}

func left() {
	if files[current].isOpen {
		files[current].isOpen = false
	} else if files[current].folder != -1 {
		current = files[current].folder
	}
}

func enter() {
	if files[current].isFolder {
		files[current].isOpen = !files[current].isOpen
	} else {
		status = "Opened " + files[current].name
	}
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(-1)
	case "\x1b[B": // Down
		move(1)
	case "\x1b[C": // Right
		right()
	case "\x1b[D": // Left
		left()
	case "\x1b[H": // Home
		move(-len(files))
	case "\x1b[F": // End
		move(len(files))
	case "\r": // Enter
		enter()
	}
}

func onAction(action osc508.Action) {
	current = slices.IndexFunc(files, func(f file) bool { return f.name == action.Key })
	if action.Name == osc508.ActionClick {
		enter()
	} else {
		files[current].isOpen = action.Name == osc508.ActionExpand
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "files",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { onAction(action) } },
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
