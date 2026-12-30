package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var output = []string{"24 tests passed", "1 test failed: login redirect"}

var (
	client *osc508.Client
	isOpen bool
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	call := &osc508.Element{
		Key:      "call",
		Role:     osc508.RoleButton,
		Label:    "Ran npm test", // without the arrow in front of it
		Expanded: osc508.False,
		Actions:  []osc508.ActionName{osc508.ActionClick, osc508.ActionExpand},
		Bounds:   &osc508.Bounds{Col: 0, Row: 0, Cols: 14, Rows: 1},
	}
	root := &osc508.Element{
		Key: "root", Role: osc508.RoleGroup, Label: "Coding agent",
		Children: []*osc508.Element{call},
	}
	if isOpen {
		call.Expanded = osc508.True
		call.Controls = []string{"output"}
		call.Actions = []osc508.ActionName{osc508.ActionClick, osc508.ActionCollapse}
		group := &osc508.Element{Key: "output", Role: osc508.RoleGroup, Label: "Output"}
		for i, line := range output {
			group.Children = append(group.Children, &osc508.Element{
				Key: line, Role: osc508.RoleText, Label: line,
				Bounds: &osc508.Bounds{Col: 2, Row: i + 1, Cols: len(line), Rows: 1},
			})
		}
		root.Children = append(root.Children, group)
	}
	return osc508.Tree{Root: root, Focus: "call"}
}

func draw() {
	arrow := "▸"
	if isOpen {
		arrow = "▾"
	}
	fmt.Printf("\x1b[H\x1b[J\x1b[7m%s Ran npm test\x1b[0m\r\n", arrow)
	if isOpen {
		for _, line := range output {
			fmt.Printf("  %s\r\n", line)
		}
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func toggle() {
	isOpen = !isOpen
}

func onKey(key string) {
	if key == " " || key == "\r" { // Space and Enter
		toggle()
	}
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionClick {
		toggle()
	} else {
		isOpen = action.Name == osc508.ActionExpand
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "agent",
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
