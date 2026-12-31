package main

import (
	"fmt"
	"os"
	"strings"
	"time"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var meters = []string{"CPU", "Memory", "Disk"}

// A real program would ask the system for these. Each line is one reading.
var readings = [][]int{
	{30, 72, 55},
	{45, 81, 55},
	{38, 92, 56},
	{60, 94, 56},
	{35, 78, 56},
}

const (
	gap   = 3 * time.Second // between two readings
	high  = 90
	width = 33
)

var (
	client  *osc508.Client
	reading int
	focus   int
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	root := &osc508.Element{Key: "root", Role: osc508.RoleGroup, Label: "Server"}
	for i, name := range meters {
		num, least, most := float64(readings[reading][i]), 0.0, 100.0
		meter := &osc508.Element{
			Key:    name,
			Role:   osc508.RoleMeter,
			Label:  name, // without the number
			Num:    &num,
			Min:    &least,
			Max:    &most,
			Bounds: &osc508.Bounds{Col: 0, Row: i + 1, Cols: width, Rows: 1},
		}
		if isHigh(i) {
			meter.Description = "Almost full" // it's red on the screen
		}
		root.Children = append(root.Children, meter)
	}
	root.Children = append(root.Children,
		&osc508.Element{Key: "status", Role: osc508.RoleStatus, Value: status()})
	return osc508.Tree{Root: root, Focus: meters[focus]}
}

func isHigh(i int) bool {
	return readings[reading][i] >= high
}

func status() string {
	for i, name := range meters {
		if isHigh(i) {
			return name + " is almost full"
		}
	}
	return ""
}

func draw() {
	fmt.Print("\x1b[H\x1b[JServer\r\n")
	for i, name := range meters {
		style := ""
		if i == focus {
			style = "\x1b[7m"
		}
		if isHigh(i) {
			style += "\x1b[31m"
		}
		number := readings[reading][i]
		bar := strings.Repeat("#", number/5) + strings.Repeat("-", 20-number/5)
		fmt.Printf("%s%-8s%s %3d%%\x1b[0m\r\n", style, name, bar, number)
	}
	fmt.Printf("\r\n%s", status())
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Runs when there's a new reading.
func tick() {
	reading = (reading + 1) % len(readings)
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		focus = max(focus-1, 0)
	case "\x1b[B": // Down
		focus = min(focus+1, len(meters)-1)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "monitor",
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

	go func() {
		for range time.Tick(gap) {
			events <- tick
		}
	}()

	for running {
		draw()
		(<-events)()
	}
}
