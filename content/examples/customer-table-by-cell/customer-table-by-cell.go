package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

var (
	columns = []string{"Name", "Email", "City", "Orders"}
	widths  = []int{11, 18, 8, 6}
)

var customers = [][]string{
	{"Ada Berg", "ada@example.com", "Oslo", "12"},
	{"Kim Lee", "kim@example.com", "Seoul", "3"},
	{"Noor Khan", "noor@example.com", "Lahore", "27"},
	{"Sam Cole", "sam@example.com", "Leeds", "8"},
	{"Tove Lind", "tove@example.com", "Umea", "1"},
}

var (
	client *osc508.Client
	row    int // the current cell, without counting the headers
	col    int
)

func keyOf(r, c int) string {
	return customers[r][0] + " " + columns[c]
}

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	header := &osc508.Element{Key: "headers", Role: osc508.RoleRow, Row: at(0)}
	for c, column := range columns {
		header.Children = append(header.Children, &osc508.Element{
			Key: column, Role: osc508.RoleColumnHeader, Label: column, Row: at(0), Col: at(c),
		})
	}
	grid := &osc508.Element{
		Key:      "customers",
		Role:     osc508.RoleGrid,
		Label:    "Customers",
		Rows:     len(customers) + 1, // with the headers
		Cols:     len(columns),
		Children: []*osc508.Element{header},
	}
	for r, customer := range customers {
		cells := &osc508.Element{Key: customer[0], Role: osc508.RoleRow, Row: at(r + 1)}
		x := 2
		for c, text := range customer {
			role := osc508.RoleGridCell
			if c == 0 {
				role = osc508.RoleRowHeader
			}
			cells.Children = append(cells.Children, &osc508.Element{
				Key:      keyOf(r, c),
				Role:     role,
				Label:    text,
				Selected: osc508.StateOf(r == row && c == col),
				Row:      at(r + 1), // the headers are row 0
				Col:      at(c),
				Actions:  []osc508.ActionName{osc508.ActionClick},
				Bounds:   &osc508.Bounds{Col: x, Row: r + 2, Cols: widths[c], Rows: 1},
			})
			x += widths[c]
		}
		grid.Children = append(grid.Children, cells)
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Database viewer",
			Children: []*osc508.Element{grid},
		},
		Focus: keyOf(row, col),
	}
}

// The library tells row 0 from no row at all, so rows and columns are pointers.
func at(i int) *int { return &i }

func draw() {
	fmt.Print("\x1b[H\x1b[J┌─ Customers ─────────────────────────────────┐\r\n")
	line(columns, -1)
	for r, customer := range customers {
		if r == row {
			line(customer, col)
		} else {
			line(customer, -1)
		}
	}
	fmt.Print("└─────────────────────────────────────────────┘\r\n")
	if client.Wanted() {
		client.Publish(describe())
	}
}

func line(cells []string, current int) {
	fmt.Print("│ ")
	for c, text := range cells {
		if c == current {
			fmt.Printf("\x1b[7m%-*s\x1b[0m", widths[c], text)
		} else {
			fmt.Printf("%-*s", widths[c], text)
		}
	}
	fmt.Print(" │\r\n")
}

func move(toRow, toCol int) {
	row = max(0, min(toRow, len(customers)-1))
	col = max(0, min(toCol, len(columns)-1))
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(row-1, col)
	case "\x1b[B": // Down
		move(row+1, col)
	case "\x1b[C": // Right
		move(row, col+1)
	case "\x1b[D": // Left
		move(row, col-1)
	case "\x1b[H": // Home
		move(row, 0)
	case "\x1b[F": // End
		move(row, len(columns)-1)
	}
}

func onAction(action osc508.Action) {
	for r := range customers {
		for c := range columns {
			if keyOf(r, c) == action.Key {
				move(r, c)
			}
		}
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "customers",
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
