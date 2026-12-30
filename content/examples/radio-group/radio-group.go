package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var options = []string{"Typical", "Minimal", "Custom"}

var (
	client   *osc508.Client
	checked  int
	onButton bool // or else the focus is on the checked option
	status   string
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "type", Role: osc508.RoleRadioGroup, Label: "Install type"}
	for i, option := range options {
		group.Children = append(group.Children, &osc508.Element{
			Key:     option,
			Role:    osc508.RoleRadio,
			Label:   option, // without the brackets around the *
			Checked: osc508.StateOf(i == checked),
			Pos:     i + 1,
			Size:    len(options),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 1, Cols: len(option) + 4, Rows: 1},
		})
	}
	button := &osc508.Element{
		Key: "next", Role: osc508.RoleButton, Label: "Next",
		Actions: []osc508.ActionName{osc508.ActionClick},
		Bounds:  &osc508.Bounds{Col: 0, Row: 5, Cols: 8, Rows: 1},
	}
	result := &osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status}
	focus := options[checked]
	if onButton {
		focus = "next"
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Installer",
			Children: []*osc508.Element{group, button, result},
		},
		Focus: focus,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JInstall type\r\n")
	for i, option := range options {
		style, mark := "", " "
		if i == checked {
			mark = "*"
			if !onButton {
				style = "\x1b[7m"
			}
		}
		fmt.Printf("%s(%s) %s\x1b[0m\r\n", style, mark, option)
	}
	style, row := "", checked+2
	if onButton {
		style, row = "\x1b[7m", 6
	}
	fmt.Printf("\r\n%s[ Next ]\x1b[0m\r\n\r\n%s", style, status)
	fmt.Printf("\x1b[%d;2H", row) // the hidden cursor follows the focus
	if client.Wanted() {
		client.Publish(describe())
	}
}

func check(i int) {
	checked = i
	onButton = false
	status = ""
}

func next() {
	// A real program would go to the next step.
	status = "Chosen: " + options[checked]
}

// Space does nothing on an option, because the one with the focus is always checked.
func press(key string) {
	switch {
	case key == "\t" || key == "\x1b[Z": // Tab and Shift+Tab
		onButton = !onButton
	case onButton:
		if key == " " || key == "\r" { // Space and Enter
			next()
		}
	case key == "\x1b[A" || key == "\x1b[D": // Up and Left
		check((checked + len(options) - 1) % len(options))
	case key == "\x1b[B" || key == "\x1b[C": // Down and Right
		check((checked + 1) % len(options))
	}
}

func onAction(action osc508.Action) {
	if action.Key == "next" {
		next()
	} else {
		check(slices.Index(options, action.Key))
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "installer",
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
				events <- func() { press(key) }
			}
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
