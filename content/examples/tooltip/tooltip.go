package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

// Each button, with its tooltip and what it says when it's done.
var buttons = []struct{ label, tooltip, done string }{
	{"Fetch", "Gets new commits, but leaves your files alone", "Fetched"},
	{"Pull", "Gets new commits and adds them to your branch", "Pulled"},
	{"Push", "Sends your commits to the server", "Pushed"},
}

var (
	client *osc508.Client
	focus  int
	isOpen = true // whether the tooltip of the button with the focus is showing
	status string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Repository"}
	for i, b := range buttons {
		button := &osc508.Element{
			Key: b.label, Role: osc508.RoleButton, Label: b.label,
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: left(i), Row: 0, Cols: len(b.label) + 4, Rows: 1},
		}
		root.Children = append(root.Children, button)
		if isOpen && i == focus {
			button.DescribedBy = []string{"tooltip"}
			root.Children = append(root.Children, &osc508.Element{
				Key: "tooltip", Role: osc508.RoleTooltip, Label: b.tooltip,
				Actions: []osc508.ActionName{osc508.ActionDismiss},
				Bounds:  &osc508.Bounds{Col: left(i), Row: 1, Cols: len(b.tooltip) + 4, Rows: 3},
			})
		}
	}
	root.Children = append(root.Children, &osc508.Element{
		Key: "status", Role: osc508.RoleStatus, Value: status,
	})
	return osc508.Tree{Root: root, Focus: buttons[focus].label} // never the tooltip
}

// The column that a button starts in, and its tooltip too.
func left(i int) int {
	col := 0
	for _, b := range buttons[:i] {
		col += len(b.label) + 5
	}
	return col
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for i, b := range buttons {
		highlight := ""
		if i == focus {
			highlight = "\x1b[7m"
		}
		fmt.Printf("%s[ %s ]\x1b[0m ", highlight, b.label)
	}
	if isOpen {
		tooltip := buttons[focus].tooltip
		line := strings.Repeat("─", len(tooltip)+2)
		drawAt(left(focus), 1, "┌"+line+"┐")
		drawAt(left(focus), 2, "│ "+tooltip+" │")
		drawAt(left(focus), 3, "└"+line+"┘")
	}
	drawAt(0, 5, status)
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawAt(col, row int, text string) {
	fmt.Printf("\x1b[%d;%dH%s", row+1, col+1, text)
}

func move(step int) {
	focus = (focus + step + len(buttons)) % len(buttons)
	isOpen = true
}

func press(i int) {
	status = buttons[i].done // a real program would run Git here
}

func onKey(key string) {
	switch key {
	case "\t":
		move(1)
	case "\x1b[Z": // Shift+Tab
		move(-1)
	case "\x1b": // Escape
		isOpen = false
	case " ", "\r":
		press(focus)
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionDismiss {
		isOpen = false
		return
	}
	for i, b := range buttons {
		if b.label == action.Key {
			press(i)
		}
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "repository",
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
