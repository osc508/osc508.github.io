package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

// A note, with the notes under it.
type note struct {
	text  string
	notes []note
}

// The versions, with the newest one first.
var versions = []struct {
	name  string
	notes []note
}{
	{"Version 2.1", []note{
		{"Search looks inside attachments", nil},
		{"Sync is faster", []note{
			{"Only changed notes are sent", nil},
			{"Photos wait for Wi-Fi", nil},
		}},
		{"Dark mode follows the system", nil},
	}},
	{"Version 2.0", []note{
		{"Notes can be pinned", nil},
		{"Notes can be exported", []note{
			{"As Markdown", nil},
			{"As PDF", nil},
		}},
	}},
}

var (
	client  *osc508.Client
	current int
)

// An element for text on the screen.
func part(role osc508.Role, text string, col, row int) *osc508.Element {
	return &osc508.Element{
		Role: role, Label: text,
		Bounds: &osc508.Bounds{Col: col, Row: row, Cols: len(text), Rows: 1},
	}
}

// Describes a list of notes, from a row of the screen, and returns the row after
// it. The notes under a note are a list inside its item.
func listOf(notes []note, col, row int) (*osc508.Element, int) {
	list := &osc508.Element{Role: osc508.RoleList}
	for i, note := range notes {
		item := &osc508.Element{
			Key: note.text, Role: osc508.RoleListItem,
			Pos: i + 1, Size: len(notes),
			Children: []*osc508.Element{part(osc508.RoleText, note.text, col, row)},
		}
		row++
		if note.notes != nil {
			var inner *osc508.Element
			inner, row = listOf(note.notes, col+2, row)
			item.Children = append(item.Children, inner)
		}
		list.Children = append(list.Children, item)
	}
	return list, row
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	version := versions[current]
	heading := part(osc508.RoleHeading, version.name, 0, 0)
	heading.Key, heading.Level = version.name, 1
	notes, _ := listOf(version.notes, 2, 2)
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "notes", Role: osc508.RoleRegion, Label: "Release Notes",
			Children: []*osc508.Element{heading, notes},
		},
		Focus: version.name,
	}
}

func draw() {
	version := versions[current]
	fmt.Printf("\x1b[H\x1b[J\x1b[1m%s\x1b[0m\r\n\r\n", version.name)
	drawNotes(version.notes, "")
	if client.Wanted() {
		client.Publish(describe())
	}
}

func drawNotes(notes []note, indent string) {
	for _, note := range notes {
		fmt.Printf("%s- %s\r\n", indent, note.text)
		drawNotes(note.notes, indent+"  ")
	}
}

func onKey(key string) {
	switch key {
	case "\x1b[C": // Right
		current = min(current+1, len(versions)-1)
	case "\x1b[D": // Left
		current = max(current-1, 0)
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "release-notes",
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
