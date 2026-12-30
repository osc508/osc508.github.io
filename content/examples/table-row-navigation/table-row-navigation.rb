require "io/console"
require "osc508"

COLUMNS = ["Name", "PID", "CPU", "Memory"]
PROCESSES = [
  ["node", "4812", "38.2%", "512 MB"],
  ["postgres", "917", "12.5%", "264 MB"],
  ["redis-server", "933", "4.1%", "38 MB"],
  ["nginx", "1204", "2.7%", "19 MB"],
  ["python3", "5530", "1.9%", "141 MB"],
  ["sshd", "702", "0.3%", "8 MB"],
  ["cron", "688", "0.1%", "3 MB"],
  ["bash", "5127", "0.0%", "6 MB"]
]
ROWS = 5 # how many processes fit on the screen

@current = 0
@top = 0 # the first process on the screen

# Describes the screen to screen readers. Runs after every frame.
def describe
  headers = COLUMNS.each_with_index.map do |column, col|
    OSC508::Element.new(:columnheader, key: column, label: column, row: 0, col: col)
  end
  rows = [OSC508::Element.new(:row, key: "headers", row: 0, children: headers)]
  # Only the processes on the screen.
  (@top...@top + ROWS).each do |i|
    name, pid, cpu, memory = PROCESSES[i]
    cells = PROCESSES[i].each_with_index.map do |text, col|
      OSC508::Element.new(
        col.zero? ? :rowheader : :gridcell,
        key: "#{pid} #{COLUMNS[col]}", label: text, row: i + 1, col: col
      )
    end
    rows << OSC508::Element.new(
      :row,
      key: pid,
      label: name,
      description: "PID #{pid}, CPU #{cpu}, memory #{memory}",
      selected: i == @current,
      pos: i + 1,
      size: PROCESSES.size,
      row: i + 1,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i - @top + 2, 42, 1),
      children: cells
    )
  end
  grid = OSC508::Element.new(
    :grid,
    key: "processes",
    label: "Processes",
    rows: PROCESSES.size + 1, # with the headers
    cols: COLUMNS.size,
    children: rows
  )
  root = OSC508::Element.new(:group, key: "root", label: "Process viewer", children: [grid])
  OSC508::Tree.new(root, focus: PROCESSES[@current][1])
end

def draw
  print "\e[H\e[J┌─ Processes ────────────────────────────┐\r\n"
  line(" ", COLUMNS)
  (@top...@top + ROWS).each { |i| line(i == @current ? ">" : " ", PROCESSES[i]) }
  print "└────────────────────────────────────────┘\r\n"
  @client.publish(describe) if @client.wanted?
end

def line(marker, cells)
  name, pid, cpu, memory = cells
  print "│ #{marker} #{name.ljust(14)}#{pid.rjust(6)}#{cpu.rjust(7)}#{memory.rjust(8)}  │\r\n"
end

def move(to)
  @current = to.clamp(0, PROCESSES.size - 1)
  @top = @top.clamp([@current - ROWS + 1, 0].max, @current) # scrolls it into view
end

def act(action)
  move(PROCESSES.index { |_, pid| pid == action.key })
end

@client = OSC508::Client.new("processes", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when "\e[A" then move(@current - 1) # Up
    when "\e[B" then move(@current + 1) # Down
    when "\e[H" then move(0) # Home
    when "\e[F" then move(PROCESSES.size - 1) # End
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
