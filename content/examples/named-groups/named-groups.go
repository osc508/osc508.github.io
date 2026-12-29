package main

import (
	"fmt"
	"os"
	"slices"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	containers = []string{"Website", "Backend"}
	keys       = []string{"website stop", "website pause", "backend stop", "backend pause"}
)

var (
	client   *osc508.Client
	isHalted [4]bool // whether each button's container is stopped, or paused
	focus    int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Containers"}
	for i, container := range containers {
		root.Children = append(root.Children, &osc508.Element{
			Key:      container,
			Role:     osc508.RoleGroup,
			Label:    container, // the panel's title, without its border
			Children: []*osc508.Element{button(i * 2), button(i*2 + 1)},
			Bounds:   &osc508.Bounds{Col: 0, Row: i * 3, Cols: 27, Rows: 3},
		})
	}
	return osc508.Tree{Root: root, Focus: keys[focus]}
}

func button(i int) *osc508.Element {
	return &osc508.Element{
		Key:  keys[i],
		Role: osc508.RoleButton,
		// Not every screen reader says which group the button is in.
		Label:   text(i) + " " + strings.ToLower(containers[i/2]),
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: 2 + i%2*12, Row: i/2*3 + 1, Cols: len(text(i)) + 4, Rows: 1},
	}
}

// What's on the button.
func text(i int) string {
	switch {
	case i%2 == 0 && isHalted[i]:
		return "Start"
	case i%2 == 0:
		return "Stop"
	case isHalted[i]:
		return "Resume"
	default:
		return "Pause"
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	for _, container := range containers {
		fmt.Printf("┌─ %s ───────────────┐\r\n", container)
		fmt.Print("│                         │\r\n")
		fmt.Print("└─────────────────────────┘\r\n")
	}
	for i := range keys {
		style := ""
		if i == focus {
			style = "\x1b[7m"
		}
		fmt.Printf("\x1b[%d;%dH%s[ %s ]\x1b[0m", i/2*3+2, i%2*12+3, style, text(i))
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func press(i int) {
	isHalted[i] = !isHalted[i]
}

func onAction(action osc508.Action) {
	if i := slices.Index(keys, action.Key); i >= 0 {
		press(i)
	}
}

func onKey(key string) {
	switch key {
	case " ", "\r": // Space and Enter
		press(focus)
	case "\t":
		focus = (focus + 1) % 4
	case "\x1b[Z": // Shift+Tab
		focus = (focus + 3) % 4
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "containers",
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
