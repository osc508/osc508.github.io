package main

import (
	"fmt"
	"os"
	"strings"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var days = []struct {
	name     string
	visitors int
}{
	{"Monday", 40},
	{"Tuesday", 62},
	{"Wednesday", 55},
	{"Thursday", 84},
	{"Friday", 71},
	{"Saturday", 23},
	{"Sunday", 12},
}

const (
	summary = "Most on Thursday, 84. Fewest on Sunday, 12."
	trend   = "Response time, down from 180 to 95 ms over the week"
	width   = 30
)

var (
	client *osc508.Client
	// Everything that the user can move to: the summary, the bars and the small chart below.
	stops = []string{"summary"}
	focus int
)

func init() {
	for _, day := range days {
		stops = append(stops, day.name)
	}
	stops = append(stops, "trend")
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	bars := &osc508.Element{Key: "bars", Role: osc508.RoleList}
	for i, day := range days {
		bars.Children = append(bars.Children, &osc508.Element{
			Key: day.name, Role: osc508.RoleListItem,
			Label: fmt.Sprintf("%s, %d", day.name, day.visitors),
			Pos:   i + 1, Size: len(days),
			Bounds: &osc508.Bounds{Col: 0, Row: i + 2, Cols: width, Rows: 1},
		})
	}
	text := &osc508.Element{
		Key: "summary", Role: osc508.RoleText, Label: summary,
		Bounds: &osc508.Bounds{Col: 0, Row: 1, Cols: len(summary), Rows: 1},
	}
	chart := &osc508.Element{
		Key: "chart", Role: osc508.RoleFigure, Label: "Visitors this week",
		Bounds:   &osc508.Bounds{Col: 0, Row: 0, Cols: len(summary), Rows: len(days) + 2},
		Children: []*osc508.Element{text, bars},
	}
	small := &osc508.Element{
		Key: "trend", Role: osc508.RoleImage, Label: trend,
		Bounds: &osc508.Bounds{Col: 0, Row: len(days) + 3, Cols: width, Rows: 1},
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleRegion, Label: "Website statistics",
			Children: []*osc508.Element{chart, small},
		},
		Focus: stops[focus],
	}
}

func draw() {
	fmt.Print("\x1b[H\x1b[JVisitors this week\r\n")
	drawLine("summary", summary)
	for _, day := range days {
		bar := strings.Repeat("#", day.visitors/4)
		drawLine(day.name, fmt.Sprintf("%s  %-22s%3d", day.name[:3], bar, day.visitors))
	}
	fmt.Print("\r\n")
	drawLine("trend", "Response time  █▇▇▅▄▂▂  95 ms")
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawLine(key, text string) {
	if key == stops[focus] {
		text = "\x1b[7m" + text + "\x1b[0m"
	}
	fmt.Print(text + "\r\n")
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		focus = max(focus-1, 0)
	case "\x1b[B": // Down
		focus = min(focus+1, len(stops)-1)
	case "\x1b[H": // Home
		focus = 0
	case "\x1b[F": // End
		focus = len(stops) - 1
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "statistics",
		OnDemand: func() { events <- func() {} }, // draws again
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
