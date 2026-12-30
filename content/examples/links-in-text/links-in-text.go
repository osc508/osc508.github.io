package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

// A link, with the text before and after it and the page that it opens.
type paragraph struct{ before, link, after, opens string }

var pages = map[string][]paragraph{
	"Syncing Notes": {
		{"Notes sync every hour, and you can ", "work offline", " in between.", "Working Offline"},
		{"If two devices changed a note, ", "choose a version", " to keep.", "Choosing A Version"},
	},
	"Working Offline": {
		{"Once you're online, ", "sync your notes", " to send your changes.", "Syncing Notes"},
	},
	"Choosing A Version": {
		{"Both versions stay until you ", "sync your notes", " again.", "Syncing Notes"},
	},
}

var (
	client *osc508.Client
	page   = "Syncing Notes"
	focus  int // 0 is the heading, 1 is the first link
)

// An element for text on the screen.
func part(role osc508.Role, text string, col, row int) *osc508.Element {
	return &osc508.Element{
		Key: text, Role: role, Label: text,
		Bounds: &osc508.Bounds{Col: col, Row: row, Cols: len(text), Rows: 1},
	}
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	heading := part(osc508.RoleHeading, page, 0, 0)
	heading.Level = 1
	root := &osc508.Element{
		Key: "help", Role: osc508.RoleRegion, Label: "Help",
		Children: []*osc508.Element{heading},
	}
	for i, p := range pages[page] {
		row := i + 2
		link := part(osc508.RoleLink, p.link, len(p.before), row)
		link.Actions = []osc508.ActionName{osc508.ActionClick}
		root.Children = append(root.Children, &osc508.Element{
			Key: fmt.Sprint("row ", row), Role: osc508.RoleParagraph,
			Children: []*osc508.Element{
				part(osc508.RoleText, p.before, 0, row),
				link,
				part(osc508.RoleText, p.after, len(p.before+p.link), row),
			},
		})
	}
	tree := osc508.Tree{Root: root, Focus: page}
	if focus > 0 {
		tree.Focus = pages[page][focus-1].link
	}
	return tree
}

func draw() {
	fmt.Printf("\x1b[H\x1b[J\x1b[1m%s\x1b[0m\r\n\r\n", page)
	for i, p := range pages[page] {
		style := "\x1b[4m"
		if i+1 == focus {
			style = "\x1b[7m"
		}
		fmt.Printf("%s%s%s\x1b[0m%s\r\n", p.before, style, p.link, p.after)
	}
	if client.Wanted() {
		client.Publish(describe())
	}
}

// Opens the page that a link is for, and moves to its heading.
func follow(link string) {
	for _, p := range pages[page] {
		if p.link == link {
			page, focus = p.opens, 0
			return
		}
	}
}

func onKey(key string) {
	links := pages[page]
	switch key {
	case "\r":
		if focus > 0 {
			follow(links[focus-1].link)
		}
	case "\t":
		focus = focus%len(links) + 1
	case "\x1b[Z": // Shift+Tab
		focus--
		if focus < 1 {
			focus = len(links)
		}
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "help",
		OnDemand: func() { events <- func() {} }, // draws again
		OnAction: func(action osc508.Action) { events <- func() { follow(action.Key) } },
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
