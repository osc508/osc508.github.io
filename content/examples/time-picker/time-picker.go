package main

import (
	"fmt"
	"os"
	"slices"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

type field struct {
	name           string
	highest, value int
}

const width = 13

var (
	client *osc508.Client
	fields = []field{{"Hours", 23, 7}, {"Minutes", 59, 30}}
	focus  int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "alarm", Role: osc508.RoleGroup, Label: "Alarm"}
	for i, f := range fields {
		num, least, most, step := float64(f.value), 0.0, float64(f.highest), 1.0
		group.Children = append(group.Children, &osc508.Element{
			Key:   f.name,
			Role:  osc508.RoleSpinButton,
			Label: f.name,
			Num:   &num, // a number, so without the zero in "07"
			Min:   &least, Max: &most, Step: &step,
			Actions: []osc508.ActionName{osc508.ActionIncrement, osc508.ActionDecrement},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 1, Cols: width, Rows: 1},
		})
	}
	return osc508.Tree{Root: group, Focus: fields[focus].name}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JAlarm\r\n")
	for i, f := range fields {
		style := ""
		if i == focus {
			style = "\x1b[7m"
		}
		fmt.Printf("%s%-9s[%02d]\x1b[0m\r\n", style, f.name, f.value)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Goes around at both ends: after 59 comes 0.
func change(step int) {
	f := &fields[focus]
	count := f.highest + 1
	f.value = (f.value + step + count) % count
}

func onKey(key string) {
	switch key {
	case "\t", "\x1b[Z": // Tab, Shift+Tab
		focus = 1 - focus
	case "\x1b[A": // Up
		change(1)
	case "\x1b[B": // Down
		change(-1)
	case "\x1b[5~": // Page Up
		change(5)
	case "\x1b[6~": // Page Down
		change(-5)
	case "\x1b[H": // Home
		fields[focus].value = 0
	case "\x1b[F": // End
		fields[focus].value = fields[focus].highest
	}
}

func onAction(action osc508.Action) {
	focus = slices.IndexFunc(fields, func(f field) bool { return f.name == action.Key })
	if action.Name == osc508.ActionIncrement {
		change(1)
	} else {
		change(-1)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "alarm",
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
