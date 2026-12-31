require "io/console"
require "osc508"

RULES = [
  "Welcome to the community garden.",
  "Each plot is 3 metres by 4.",
  "Plots are given out in March.",
  "Water your plot in the morning.",
  "The shed has tools for everybody.",
  "Clean the tools before you put them back.",
  "Compost goes in the green bin.",
  "Dogs have to stay on a lead.",
  "The gate closes at sunset.",
  "Bring your own gloves and seeds.",
  "Harvest day is in early September.",
  "Questions? Ask Kim at plot 7."
]
ROWS = 5 # how many lines fit on the screen
WIDTH = 42
LAST = RULES.size - ROWS # the furthest that it scrolls

@top = 0 # the first line on the screen
@current = 0 # the line that the user is on
@on_scrollbar = false # whether the focus is there instead of in the text

# Describes the screen to screen readers. Runs after every frame.
def describe
  lines = RULES[@top, ROWS].each_with_index.map do |line, i|
    OSC508::Element.new(
      :text,
      key: "line #{@top + i + 1}",
      label: line,
      bounds: OSC508::Bounds.new(0, i, WIDTH, 1)
    )
  end
  panel = OSC508::Element.new(
    :group,
    key: "rules",
    label: "Rules",
    description: "Lines #{@top + 1} to #{@top + ROWS} of #{RULES.size}",
    actions: [:scroll_up, :scroll_down],
    bounds: OSC508::Bounds.new(0, 0, WIDTH, ROWS),
    children: lines
  )
  scrollbar = OSC508::Element.new(
    :scrollbar,
    key: "scrollbar",
    label: "Rules",
    num: @top,
    min: 0,
    max: LAST,
    step: 1,
    controls: ["rules"],
    actions: [:increment, :decrement],
    bounds: OSC508::Bounds.new(WIDTH + 1, 0, 1, ROWS)
  )
  root = OSC508::Element.new(
    :region, key: "root", label: "Garden", children: [panel, scrollbar]
  )
  OSC508::Tree.new(root, focus: @on_scrollbar ? "scrollbar" : "line #{@current + 1}")
end

def draw
  print "\e[H\e[J"
  thumb = @top * 3 / LAST # it's two rows high
  ROWS.times do |i|
    style = "\e[7m" if !@on_scrollbar && @top + i == @current
    bar = [thumb, thumb + 1].include?(i) ? "█" : "│"
    colour = "\e[36m" if @on_scrollbar
    print "#{style}#{RULES[@top + i].ljust(WIDTH)}\e[0m #{colour}#{bar}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# Moves the focus this many lines, and scrolls if the new one isn't on the screen.
def move(lines)
  @current = (@current + lines).clamp(0, RULES.size - 1)
  @top = @top.clamp([@current - ROWS + 1, 0].max, @current)
end

# Scrolls this many lines, and keeps the current line on the screen.
def scroll(lines)
  @top = (@top + lines).clamp(0, LAST)
  @current = @current.clamp(@top, @top + ROWS - 1)
end

def press(key)
  lines = case key
  when "\e[A" then -1 # Up
  when "\e[B" then 1 # Down
  when "\e[5~" then -ROWS # Page Up
  when "\e[6~" then ROWS # Page Down
  when "\e[H" then -RULES.size # Home
  when "\e[F" then RULES.size # End
  else 0
  end
  @on_scrollbar = !@on_scrollbar if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
  @on_scrollbar ? scroll(lines) : move(lines)
end

def act(action)
  case action.name
  when :scroll_up then scroll(-ROWS)
  when :scroll_down then scroll(ROWS)
  when :increment then scroll(1)
  when :decrement then scroll(-1)
  end
end

@client = OSC508::Client.new("garden", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    press(data)
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
