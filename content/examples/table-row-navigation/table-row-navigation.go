package main

import (
	"fmt"
	"os"

	osc508 "github.com/osc508/go"
	"golang.org/x/term"
)

type process struct{ name, pid, cpu, memory string }

var columns = []string{"Name", "PID", "CPU", "Memory"}

var processes = []process{
	{"node", "4812", "38.2%", "512 MB"},
	{"postgres", "917", "12.5%", "264 MB"},
	{"redis-server", "933", "4.1%", "38 MB"},
	{"nginx", "1204", "2.7%", "19 MB"},
	{"python3", "5530", "1.9%", "141 MB"},
	{"sshd", "702", "0.3%", "8 MB"},
	{"cron", "688", "0.1%", "3 MB"},
	{"bash", "5127", "0.0%", "6 MB"},
}

const rows = 5 // how many processes fit on the screen

var (
	client  *osc508.Client
	current int
	top     int // the first process on the screen
)

// Describes the screen to screen readers. Runs after every frame.
func describe() osc508.Tree {
	header := &osc508.Element{Key: "headers", Role: osc508.RoleRow, Row: at(0)}
	for col, column := range columns {
		header.Children = append(header.Children, &osc508.Element{
			Key: column, Role: osc508.RoleColumnHeader, Label: column, Row: at(0), Col: at(col),
		})
	}
	grid := &osc508.Element{
		Key:      "processes",
		Role:     osc508.RoleGrid,
		Label:    "Processes",
		Rows:     len(processes) + 1, // with the headers
		Cols:     len(columns),
		Children: []*osc508.Element{header},
	}
	for i := top; i < top+rows; i++ { // only the processes on the screen
		p := processes[i]
		row := &osc508.Element{
			Key:         p.pid,
			Role:        osc508.RoleRow,
			Label:       p.name,
			Description: "PID " + p.pid + ", CPU " + p.cpu + ", memory " + p.memory,
			Selected:    osc508.StateOf(i == current),
			Pos:         i + 1,
			Size:        len(processes),
			Row:         at(i + 1),
			Actions:     []osc508.ActionName{osc508.ActionClick},
			Bounds:      &osc508.Bounds{Col: 0, Row: i - top + 2, Cols: 42, Rows: 1},
		}
		for col, text := range []string{p.name, p.pid, p.cpu, p.memory} {
			role := osc508.RoleGridCell
			if col == 0 {
				role = osc508.RoleRowHeader
			}
			row.Children = append(row.Children, &osc508.Element{
				Key: p.pid + " " + columns[col], Role: role, Label: text, Row: at(i + 1), Col: at(col),
			})
		}
		grid.Children = append(grid.Children, row)
	}
	return osc508.Tree{
		Root: &osc508.Element{
			Key: "root", Role: osc508.RoleGroup, Label: "Process viewer",
			Children: []*osc508.Element{grid},
		},
		Focus: processes[current].pid,
	}
}

// The library tells row 0 from no row at all, so rows and columns are pointers.
func at(i int) *int { return &i }

func draw() {
	fmt.Print("\x1b[H\x1b[J┌─ Processes ────────────────────────────┐\r\n")
	line(" ", process{columns[0], columns[1], columns[2], columns[3]})
	for i := top; i < top+rows; i++ {
		marker := " "
		if i == current {
			marker = ">"
		}
		line(marker, processes[i])
	}
	fmt.Print("└────────────────────────────────────────┘\r\n")
	if client.Wanted() {
		client.Publish(describe())
	}
}

func line(marker string, p process) {
	fmt.Printf("│ %s %-14s%6s%7s%8s  │\r\n", marker, p.name, p.pid, p.cpu, p.memory)
}

func move(to int) {
	current = max(0, min(to, len(processes)-1))
	top = max(current-rows+1, min(top, current)) // scrolls it into view
}

func onKey(key string) {
	switch key {
	case "\x1b[A": // Up
		move(current - 1)
	case "\x1b[B": // Down
		move(current + 1)
	case "\x1b[H": // Home
		move(0)
	case "\x1b[F": // End
		move(len(processes) - 1)
	}
}

func onAction(action osc508.Action) {
	for i, p := range processes {
		if p.pid == action.Key {
			move(i)
		}
	}
}

func main() {
	// Everything that changes the program runs here, one at a time.
	events := make(chan func(), 64)
	running := true

	client = osc508.New(os.Stdout, osc508.Options{
		Name:     "processes",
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
