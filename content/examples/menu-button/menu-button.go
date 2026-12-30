package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var items = []string{"File", "Folder", "Link"}

var (
	client *osc508.Client
	item   = -1 // the current one in the menu, or -1 when it's closed
	status string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	button := &osc508.Element{
		Key:      "new",
		Role:     osc508.RoleButton,
		Label:    "New",
		Expanded: osc508.StateOf(item >= 0),
		Actions:  []osc508.ActionName{osc508.ActionClick},
		Bounds:   &osc508.Bounds{Col: 0, Row: 0, Cols: 9, Rows: 1},
	}
	children := []*osc508.Element{button}
	focus := "new"
	if item >= 0 {
		button.Controls = []string{"menu"}
		children = append(children, describeMenu())
		focus = items[item]
	}
	children = append(children, &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status})
	return osc508.Tree{
		Root:  &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "File manager", Children: children},
		Focus: focus,
	}
}

func describeMenu() *osc508.Element {
	menu := &osc508.Element{
		Key:     "menu",
		Role:    osc508.RoleMenu,
		Label:   "New",
		Actions: []osc508.ActionName{osc508.ActionDismiss},
		Bounds:  &osc508.Bounds{Col: 0, Row: 1, Cols: 12, Rows: len(items) + 2},
	}
	for i, label := range items {
		menu.Children = append(menu.Children, &osc508.Element{
			Key:     label,
			Role:    osc508.RoleMenuItem,
			Label:   label,
			Pos:     i + 1,
			Size:    len(items),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 1, Row: i + 2, Cols: 10, Rows: 1},
		})
	}
	return menu
}

func draw() {
	fmt.Print("\x1b[H\x1b[J" + highlight("[ New v ]", item < 0))
	drawAt(0, 7, status)
	if item >= 0 {
		drawAt(0, 1, "┌──────────┐")
		for i, label := range items {
			drawAt(0, i+2, "│"+highlight(fmt.Sprintf(" %-9s", label), i == item)+"│")
		}
		drawAt(0, len(items)+2, "└──────────┘")
	}
	// Leaves the terminal's own cursor on the current item, although it's hidden.
	if item >= 0 {
		drawAt(2, item+2, "")
	} else {
		drawAt(2, 0, "")
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func highlight(text string, isCurrent bool) string {
	if isCurrent {
		return "\x1b[7m" + text + "\x1b[0m"
	}
	return text
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func openMenu(index int) {
	item = index
	status = ""
}

func choose() {
	status = items[item] + " created"
	item = -1 // closes the menu, which moves the focus back to the button
}

func onKey(key string) {
	if item < 0 {
		switch key {
		case "\r", " ", "\x1b[B": // Enter, Space and Down
			openMenu(0)
		case "\x1b[A": // Up
			openMenu(len(items) - 1)
		}
		return
	}
	switch key {
	case "\x1b[A": // Up
		item = (item + len(items) - 1) % len(items)
	case "\x1b[B": // Down
		item = (item + 1) % len(items)
	case "\r", " ": // Enter and Space
		choose()
	case "\x1b": // Escape
		item = -1
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionDismiss {
		item = -1
	} else if action.Key != "new" {
		item = slices.Index(items, action.Key)
		choose()
	} else if item < 0 {
		openMenu(0)
	} else {
		item = -1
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
