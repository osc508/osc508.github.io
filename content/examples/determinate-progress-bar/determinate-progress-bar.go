package main

import (
	"fmt"
	"os"
	"strings"
	"time"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

const (
	width = 40                     // of the bar on the screen
	gap   = 250 * time.Millisecond // between two frames
)

var (
	client  *osc508.Client
	status  string
	percent int
)

// Everything that changes the program runs here, one at a time.
var events = make(chan func(), 64)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	children := []*osc508.Element{
		{
			Key: "update", Role: osc508.RoleButton, Label: "Update",
			Actions: []osc508.ActionName{osc508.ActionClick},
			Bounds:  &osc508.Bounds{Col: 0, Row: 0, Cols: 10, Rows: 1},
		},
		{
			// Says what's happening, but not how far along it is.
			Key: "status", Role: osc508.RoleStatus, Value: status,
			Bounds: &osc508.Bounds{Col: 0, Row: 2, Cols: width, Rows: 1},
		},
	}
	if status == "Downloading" {
		num, least, most := float64(percent), 0.0, 100.0
		children = append(children, &osc508.Element{
			Key: "download", Role: osc508.RoleProgressBar, Label: "Download",
			Num: &num, Min: &least, Max: &most,
			Bounds: &osc508.Bounds{Col: 0, Row: 3, Cols: width, Rows: 1},
		})
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Updater",
			Children: children,
		},
		Focus: "update",
	}
}

// The bar on the screen.
func bar() string {
	if status != "Downloading" {
		return ""
	}
	full := percent * width / 100
	return strings.Repeat("#", full) + strings.Repeat("-", width-full) + fmt.Sprintf(" %d%%", percent)
}

func draw() {
	fmt.Printf("\x1b[H\x1b[J\x1b[7m[ Update ]\x1b[0m\r\n\r\n%s\r\n%s", status, bar())
	if client.Wanted() {
		client.Publish(describe())
	}
}

func update() {
	if status == "Downloading" {
		return
	}
	status = "Downloading"
	percent = 0
	time.AfterFunc(gap, func() { events <- tick })
}

// Runs several times a second while there's something to wait for.
func tick() {
	if percent < 100 {
		percent += 2
	} else {
		// 100% has been shown for one frame by now, so that it's read out.
		status = "Update downloaded"
	}
	if status == "Downloading" {
		time.AfterFunc(gap, func() { events <- tick })
	}
}

func onKey(key string) {
	if key == " " || key == "\r" { // Space and Enter
		update()
	}
}

func main() {
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "updater",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { update() } },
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
