package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var settings = []string{"Line numbers", "Word wrap", "Autosave"}

const width = 23

var (
	client *osc508.Client
	on     = map[string]bool{"Line numbers": true}
	focus  int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "settings", Role: osc508.RoleGroup, Label: "Settings"}
	for i, setting := range settings {
		group.Children = append(group.Children, &osc508.Element{
			Key:     setting,
			Role:    osc508.RoleSwitch,
			Label:   setting, // without "On" or "Off"
			Checked: osc508.StateOf(on[setting]),
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 1, Cols: width, Rows: 1},
		})
	}
	return osc508.Tree{Root: group, Focus: settings[focus]}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JSettings\r\n")
	for i, setting := range settings {
		style, state := "", "(O  ) Off"
		if i == focus {
			style = "\x1b[7m"
		}
		if on[setting] {
			state = "(  O) On "
		}
		fmt.Printf("%s%-14s%s\x1b[0m\r\n", style, setting, state)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func toggle(setting string) {
	on[setting] = !on[setting]
}

func onKey(key string) {
	switch key {
	case " ", "\r":
		toggle(settings[focus])
	case "\t":
		focus = (focus + 1) % len(settings)
	case "\x1b[Z": // Shift+Tab
		focus = (focus + len(settings) - 1) % len(settings)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "settings",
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
