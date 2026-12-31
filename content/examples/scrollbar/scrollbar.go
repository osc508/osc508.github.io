package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var rules = []string{
	"Welcome to the community garden.",
	"Each plot is 3 metres by 4.",
	"Plots are given out in March.",
	"Water your plot in the morning.",
	"The shed has tools for everybody.",
	"Clean the tools before you put them back.",
	"Compost goes in the green bin.",
	"Dogs have to stay on a lead.",
	"The gate closes at sunset.",
	"Bring your own gloves and seeds.",
	"Harvest day is in early September.",
	"Questions? Ask Kim at plot 7.",
}

const (
	rows  = 5 // how many lines fit on the screen
	width = 42
)

var (
	client      *osc508.Client
	last        = len(rules) - rows // the furthest that it scrolls
	top         int                 // the first line on the screen
	current     int                 // the line that the user is on
	onScrollbar bool                // whether the focus is there instead of in the text
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	panel := &osc508.Element{
		Key: "rules", Role: osc508.RoleGroup, Label: "Rules",
		Description: fmt.Sprintf("Lines %d to %d of %d", top+1, top+rows, len(rules)),
		Actions:     []osc508.ActionName{osc508.ActionScrollUp, osc508.ActionScrollDown},
		Bounds:      &osc508.Bounds{Col: 0, Row: 0, Cols: width, Rows: rows},
	}
	for i := range rows {
		panel.Children = append(panel.Children, &osc508.Element{
			Key: fmt.Sprintf("line %d", top+i+1), Role: osc508.RoleText, Label: rules[top+i],
			Bounds: &osc508.Bounds{Col: 0, Row: i, Cols: width, Rows: 1},
		})
	}
	num, least, most, step := float64(top), 0.0, float64(last), 1.0
	scrollbar := &osc508.Element{
		Key: "scrollbar", Role: osc508.RoleScrollbar, Label: "Rules",
		Num: &num, Min: &least, Max: &most, Step: &step,
		Controls: []string{"rules"},
		Actions:  []osc508.ActionName{osc508.ActionIncrement, osc508.ActionDecrement},
		Bounds:   &osc508.Bounds{Col: width + 1, Row: 0, Cols: 1, Rows: rows},
	}
	focus := fmt.Sprintf("line %d", current+1)
	if onScrollbar {
		focus = "scrollbar"
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleRegion, Label: "Garden",
			Children: []*osc508.Element{panel, scrollbar},
		},
		Focus: focus,
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[J")
	thumb := top * 3 / last // it's two rows high
	for i := range rows {
		style, colour, bar := "", "", "│"
		if onScrollbar {
			colour = "\x1b[36m"
		} else if top+i == current {
			style = "\x1b[7m"
		}
		if i == thumb || i == thumb+1 {
			bar = "█"
		}
		fmt.Printf("%s%-*s\x1b[0m %s%s\x1b[0m\r\n", style, width, rules[top+i], colour, bar)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
func move(lines int) {
	current = max(0, min(current+lines, len(rules)-1))
	top = max(current-rows+1, min(top, current))
}

// Scrolls this many lines, and keeps the current line on the screen.
func scroll(lines int) {
	top = max(0, min(top+lines, last))
	current = max(top, min(current, top+rows-1))
}

func onKey(key string) {
	step := move
	if onScrollbar {
		step = scroll
	}
	switch key {
	case "\t", "\x1b[Z": // Tab and Shift+Tab
		onScrollbar = !onScrollbar
	case "\x1b[A": // Up
		step(-1)
	case "\x1b[B": // Down
		step(1)
	case "\x1b[5~": // Page Up
		step(-rows)
	case "\x1b[6~": // Page Down
		step(rows)
	case "\x1b[H": // Home
		step(-len(rules))
	case "\x1b[F": // End
		step(len(rules))
	}
}

func onAction(action osc508.Action) {
	switch action.Name {
	case osc508.ActionScrollUp:
		scroll(-rows)
	case osc508.ActionScrollDown:
		scroll(rows)
	case osc508.ActionIncrement:
		scroll(1)
	case osc508.ActionDecrement:
		scroll(-1)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "garden",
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
