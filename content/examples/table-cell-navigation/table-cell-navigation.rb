require "io/console"
require "osc508"

COLUMNS = ["Name", "Email", "City", "Orders"]
WIDTHS = [11, 18, 8, 6]
CUSTOMERS = [
  ["Ada Berg", "ada@example.com", "Oslo", "12"],
  ["Kim Lee", "kim@example.com", "Seoul", "3"],
  ["Noor Khan", "noor@example.com", "Lahore", "27"],
  ["Sam Cole", "sam@example.com", "Leeds", "8"],
  ["Tove Lind", "tove@example.com", "Umea", "1"]
]

@row = 0 # the current cell, without counting the headers
@col = 0

def key(row, col) = "#{CUSTOMERS[row][0]} #{COLUMNS[col]}"

# Describes the screen to screen readers. Runs after every frame.
def describe
  headers = COLUMNS.each_with_index.map do |column, col|
    OSC508::Element.new(:columnheader, key: column, label: column, row: 0, col: col)
  end
  rows = CUSTOMERS.each_with_index.map do |customer, r|
    cells = customer.each_with_index.map do |text, c|
      OSC508::Element.new(
        c.zero? ? :rowheader : :gridcell,
        key: key(r, c),
        label: text,
        selected: [r, c] == [@row, @col],
        row: r + 1, # the headers are row 0
        col: c,
        actions: [:click],
        bounds: OSC508::Bounds.new(2 + WIDTHS.take(c).sum, r + 2, WIDTHS[c], 1)
      )
    end
    OSC508::Element.new(:row, key: customer[0], row: r + 1, children: cells)
  end
  grid = OSC508::Element.new(
    :grid,
    key: "customers",
    label: "Customers",
    rows: CUSTOMERS.size + 1, # with the headers
    cols: COLUMNS.size,
    children: [OSC508::Element.new(:row, key: "headers", row: 0, children: headers), *rows]
  )
  root = OSC508::Element.new(:group, key: "root", label: "Database viewer", children: [grid])
  OSC508::Tree.new(root, focus: key(@row, @col))
end

def draw
  print "\e[H\e[J┌─ Customers ─────────────────────────────────┐\r\n"
  line(COLUMNS)
  CUSTOMERS.each_with_index { |customer, r| line(customer, r == @row ? @col : nil) }
  print "└─────────────────────────────────────────────┘\r\n"
  @client.publish(describe) if @client.wanted?
end

def line(cells, current = nil)
  texts = cells.zip(WIDTHS).map { |text, width| text.ljust(width) }
  texts[current] = "\e[7m#{texts[current]}\e[0m" if current
  print "│ #{texts.join} │\r\n"
end

def move(row, col)
  @row = row.clamp(0, CUSTOMERS.size - 1)
  @col = col.clamp(0, COLUMNS.size - 1)
end

def act(action)
  CUSTOMERS.each_index do |r|
    COLUMNS.each_index { |c| move(r, c) if key(r, c) == action.key }
  end
end

@client = OSC508::Client.new("customers", on_action: ->(action) { act(action) })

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
    when "\e[A" then move(@row - 1, @col) # Up
    when "\e[B" then move(@row + 1, @col) # Down
    when "\e[C" then move(@row, @col + 1) # Right
    when "\e[D" then move(@row, @col - 1) # Left
    when "\e[H" then move(@row, 0) # Home
    when "\e[F" then move(@row, COLUMNS.size - 1) # End
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
