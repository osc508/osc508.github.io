require "io/console"
require "osc508"

# Each part of the document: the row that it starts on, its role and its text.
BLOCKS = [
  [0, :heading, "Notes"],
  [2, :paragraph, "Notes keeps your ideas in one place, and\nsyncs them between your devices."],
  [5, :heading, "Install"],
  [7, :code, "make install\nnotes login"],
  [10, :note, "Your old notes aren't changed."],
  [12, :heading, "Syncing"],
  [14, :paragraph, "Notes sync every hour, and you can work\noffline in between."],
  [17, :image, "A laptop and a phone, both connected to a server"]
]
DRAWING = "[Laptop] <--> [Server] <--> [Phone]"
STYLES = { heading: "\e[1m", code: "\e[36m", note: "Note: " }
HEIGHT = 12 # how many rows fit on the screen

@current = 0
@top = 0 # the first block on the screen

# The row after a block.
def end_of(i)
  row, _, text = BLOCKS[i]
  row + text.lines.size
end

# The last block that fits on the screen.
def last
  BLOCKS.each_index.select { |i| end_of(i) - BLOCKS[@top][0] <= HEIGHT }.max
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  first = BLOCKS[@top][0]
  children = BLOCKS[@top..last].map do |row, role, text|
    # Code keeps its line breaks. In other text, they're only there to fit the screen.
    content = role == :code ? { value: text } : { label: text.tr("\n", " ") }
    content[:level] = row.zero? ? 1 : 2 if role == :heading
    bounds = OSC508::Bounds.new(0, row - first, 50, text.lines.size)
    OSC508::Element.new(role, key: "row #{row}", bounds: bounds, **content)
  end
  document = OSC508::Element.new(
    :document,
    key: "document",
    label: "README.md",
    description: "Lines #{first + 1} to #{end_of(last)} of #{end_of(BLOCKS.size - 1)}",
    actions: [:scroll_up, :scroll_down],
    bounds: OSC508::Bounds.new(0, 0, 50, HEIGHT),
    children: children
  )
  OSC508::Tree.new(document, focus: "row #{BLOCKS[@current][0]}")
end

def draw
  print "\e[H\e[J"
  (@top..last).each do |i|
    _, role, text = BLOCKS[i]
    marker = i == @current ? ">" : " "
    (role == :image ? DRAWING : text).each_line(chomp: true) do |line|
      print "#{marker} #{STYLES[role]}#{line}\e[0m\r\n"
    end
    print "\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# Moves to a block, and scrolls until all of it is on the screen.
def move(to)
  @current = to.clamp(0, BLOCKS.size - 1)
  @top = [@top, @current].min
  @top += 1 while last < @current
end

# Moves to the next or the previous heading, if there is one.
def move_to_heading(step)
  i = @current + step
  i += step while i.between?(0, BLOCKS.size - 1) && BLOCKS[i][1] != :heading
  move(i) if i.between?(0, BLOCKS.size - 1)
end

def page_down
  following = last + 1
  @top = following if following < BLOCKS.size
  move(following)
end

def page_up
  before = [@top - 1, 0].max
  @top = 0
  @top += 1 while last < before
  @current = @top
end

def act(action)
  action.name == :scroll_down ? page_down : page_up
end

@client = OSC508::Client.new("reader", on_action: ->(action) { act(action) })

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
    when "\e[5~" then page_up # Page Up
    when "\e[6~" then page_down # Page Down
    when "\e[H" then move(0) # Home
    when "\e[F" then move(BLOCKS.size - 1) # End
    when "h" then move_to_heading(1)
    when "H" then move_to_heading(-1)
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
