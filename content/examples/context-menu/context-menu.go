package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const hint = "Press m for a menu"

var files = []string{"app.ts", "login.ts", "menu.ts"}

type menuItem struct {
	label string
	key   string // chooses it
	done  string // what the status says then
}

var items = []menuItem{
	{"Open", "o", "Opened"},
	{"Stage", "s", "Staged"},
	{"Discard", "d", "Discarded"},
}

var (
	client *osc508.Client
	file   int  // the current one
	item   = -1 // the current one in the menu, or -1 when it's closed
	status string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	list := &osc508.Element{Key: "files", Role: osc508.RoleListbox, Label: "Files", Description: hint}
	for i, name := range files {
		list.Children = append(list.Children, &osc508.Element{
			Key:      name,
			Role:     osc508.RoleOption,
			Label:    name,
			Selected: osc508.StateOf(i == file),
			Pos:      i + 1,
			Size:     len(files),
			Actions:  []osc508.ActionName{osc508.ActionFocus, osc508.ActionShowContextMenu},
			Bounds:   &osc508.Bounds{Col: 0, Row: i + 1, Cols: 24, Rows: 1},
		})
	}
	children := []*osc508.Element{list}
	focus := files[file]
	if item >= 0 {
		children = append(children, describeMenu())
		focus = items[item].label
	}
	children = append(children, &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status})
	return osc508.Tree{
		Root:  &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Changes", Children: children},
		Focus: focus,
	}
}

func describeMenu() *osc508.Element {
	menu := &osc508.Element{
		Key:     "menu",
		Role:    osc508.RoleMenu,
		Label:   "Actions",
		Actions: []osc508.ActionName{osc508.ActionDismiss},
		Bounds:  &osc508.Bounds{Col: 6, Row: file + 2, Cols: 15, Rows: len(items) + 2},
	}
	for i, it := range items {
		menu.Children = append(menu.Children, &osc508.Element{
			Key:         it.label,
			Role:        osc508.RoleMenuItem,
			Label:       it.label,
			Description: it.key,
			Pos:         i + 1,
			Size:        len(items),
			Actions:     []osc508.ActionName{osc508.ActionClick},
			Bounds:      &osc508.Bounds{Col: 7, Row: file + i + 3, Cols: 13, Rows: 1},
		})
	}
	return menu
}

func draw() {
	fmt.Print("\x1b[H\x1b[J┌─ Files ──────────────┐\r\n")
	for i, name := range files {
		marker := " "
		if i == file {
			marker = ">"
		}
		fmt.Printf("│ %s %-18s │\r\n", marker, name)
	}
	fmt.Print("└──────────────────────┘\r\n")
	fmt.Print(hint + "\r\n" + status)
	if item >= 0 {
		drawAt(6, file+2, "┌─────────────┐")
		for i, it := range items {
			style := ""
			if i == item {
				style = "\x1b[7m"
			}
			drawAt(6, file+i+3, fmt.Sprintf("│%s %-10s%s \x1b[0m│", style, it.label, it.key))
		}
		drawAt(6, file+len(items)+3, "└─────────────┘")
	}
	// Leaves the terminal's own cursor on the current item, although it's hidden.
	if item >= 0 {
		drawAt(8, file+item+3, "")
	} else {
		drawAt(4, file+1, "")
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func move(step int) {
	if item >= 0 {
		item = (item + step + len(items)) % len(items)
	} else {
		file = max(0, min(file+step, len(files)-1))
	}
}

func openMenu() {
	item = 0
	status = ""
}

func choose(index int) {
	status = items[index].done + " " + files[file]
	item = -1 // closes the menu, which moves the focus back to the file
}

func onKey(key string) {
	index := slices.IndexFunc(items, func(it menuItem) bool { return it.key == key })
	switch {
	case key == "\x1b[A": // Up
		move(-1)
	case key == "\x1b[B": // Down
		move(1)
	case item < 0:
		if key == "m" {
			openMenu()
		}
	case key == "\x1b": // Escape
		item = -1
	case key == "\r": // Enter
		choose(item)
	case index >= 0:
		choose(index)
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionDismiss:
		item = -1
	case osc508.ActionClick:
		choose(slices.IndexFunc(items, func(it menuItem) bool { return it.label == action.Key }))
	case osc508.ActionShowContextMenu:
		file = slices.Index(files, action.Key)
		openMenu()
	case osc508.ActionFocus:
		file = slices.Index(files, action.Key)
		item = -1
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "changes",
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
