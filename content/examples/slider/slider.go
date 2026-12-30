package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var sliders = []string{"Master", "Music", "Effects"}

const (
	step  = 5
	width = 35
)

var (
	client *osc508.Client
	volume = map[string]int{"Master": 80, "Music": 50, "Effects": 65}
	focus  int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	group := &osc508.Element{Key: "mixer", Role: osc508.RoleGroup, Label: "Volume"}
	for i, name := range sliders {
		num, least, most, by := float64(volume[name]), 0.0, 100.0, float64(step)
		group.Children = append(group.Children, &osc508.Element{
			Key:     name,
			Role:    osc508.RoleSlider,
			Label:   name, // without the number
			Num:     &num,
			Min:     &least,
			Max:     &most,
			Step:    &by,
			Actions: []osc508.ActionName{osc508.ActionIncrement, osc508.ActionDecrement},
			Bounds:  &osc508.Bounds{Col: 0, Row: i + 1, Cols: width, Rows: 1},
		})
	}
	return osc508.Tree{Root: group, Focus: sliders[focus]}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JVolume\r\n")
	for i, name := range sliders {
		style := ""
		if i == focus {
			style = "\x1b[7m"
		}
		filled := volume[name] / step
		bar := strings.Repeat("=", filled) + "O" + strings.Repeat("-", 20-filled)
		fmt.Printf("%s%-9s%s %3d%%\x1b[0m\r\n", style, name, bar, volume[name])
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

func change(name string, number int) {
	volume[name] = max(0, min(100, number))
}

func onAction(action osc508.Action) {
	if action.Name == osc508.ActionIncrement {
		change(action.Key, volume[action.Key]+step)
	} else {
		change(action.Key, volume[action.Key]-step)
	}
}

func onKey(key string) {
	name := sliders[focus]
	switch key {
	case "\x1b[C", "\x1b[A": // Right and Up
		change(name, volume[name]+step)
	case "\x1b[D", "\x1b[B": // Left and Down
		change(name, volume[name]-step)
	case "\x1b[H", "\x1b[1~": // Home
		change(name, 0)
	case "\x1b[F", "\x1b[4~": // End
		change(name, 100)
	case "\t":
		focus = (focus + 1) % len(sliders)
	case "\x1b[Z": // Shift+Tab
		focus = (focus + len(sliders) - 1) % len(sliders)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "mixer",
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
