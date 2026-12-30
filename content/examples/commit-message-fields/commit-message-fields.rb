require "io/console"
require "osc508"

FIELDS = { "summary" => "Summary", "description" => "Description" }
TAB_ORDER = [*FIELDS.keys, "commit"]
ROWS = { "summary" => 0, "description" => 2, "commit" => 7 }
HEIGHTS = { "summary" => 1, "description" => 4 }
COL = 13 # where the fields start
WIDTH = 40 # of a field

@focus = "summary"
@values = FIELDS.transform_values { "" }
@caret = 0 # in the field that has the focus
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    *FIELDS.keys.map { |key| field(key) },
    OSC508::Element.new(
      :button,
      key: "commit",
      label: "Commit",
      actions: [:click],
      bounds: OSC508::Bounds.new(COL, ROWS["commit"], 10, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "New commit", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def field(key)
  OSC508::Element.new(
    :textbox,
    key: key,
    label: FIELDS[key],
    multiline: key == "description",
    placeholder: key == "description" ? "Optional" : nil,
    value: @values[key],
    selection: key == @focus ? OSC508::Selection.new(@caret, @caret) : nil,
    actions: [:focus],
    bounds: OSC508::Bounds.new(COL, ROWS[key], WIDTH, HEIGHTS[key])
  )
end

def draw
  print "\e[?25l\e[H\e[J"
  FIELDS.each do |key, label|
    draw_at(0, ROWS[key], "#{label}:")
    lines = lines_of(@values[key])
    HEIGHTS[key].times do |i|
      draw_at(COL, ROWS[key] + i, "\e[4m#{lines[i].to_s.ljust(WIDTH)}\e[0m")
    end
  end
  draw_at(COL, ROWS["description"], "\e[2;4mOptional\e[0m") if @values["description"].empty?
  style = "\e[7m" if @focus == "commit"
  draw_at(COL, ROWS["commit"], "#{style}[ Commit ]\e[0m")
  draw_at(COL, 9, @status)
  if FIELDS.key?(@focus)
    line, col = position
    draw_at(COL + col, ROWS[@focus] + line, "\e[?25h") # shows the cursor
  end
  @client.publish(describe) if @client.wanted?
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def lines_of(text)
  text.empty? ? [""] : text.split("\n", -1)
end

# The line that the caret is on, and how far along it.
def position
  before = lines_of(@values[@focus][...@caret])
  [before.size - 1, before.last.length]
end

def move_to(key)
  @focus = key
  @caret = @values.fetch(key, "").length
end

def move_line(step)
  lines = lines_of(@values[@focus])
  line, col = position
  line += step
  return unless line.between?(0, lines.size - 1)

  start = lines.take(line).sum { |other| other.length + 1 }
  @caret = start + [col, lines[line].length].min
end

def edit(text, caret)
  lines = lines_of(text)
  return if lines.size > HEIGHTS[@focus] || lines.any? { |line| line.length >= WIDTH }

  @values[@focus] = text
  @caret = caret
  @status = ""
end

def commit
  if @values["summary"].empty?
    @status = "Enter a summary first"
  else
    # A real program would run Git.
    @status = "Committed: #{@values["summary"]}"
    @values = FIELDS.transform_values { "" }
    @caret = 0
  end
end

def press(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    step = key == "\t" ? 1 : -1
    move_to(TAB_ORDER[(TAB_ORDER.index(@focus) + step) % TAB_ORDER.size])
  elsif FIELDS.key?(@focus)
    type(key)
  elsif [" ", "\r"].include?(key) # Space and Enter
    commit
  end
end

# Handles a key in a field.
def type(key)
  text = @values[@focus]
  case key
  when "\e[D" # Left
    @caret = [@caret - 1, 0].max
  when "\e[C" # Right
    @caret = [@caret + 1, text.length].min
  when "\e[A" # Up
    move_line(-1)
  when "\e[B" # Down
    move_line(1)
  when "\r" # Enter
    if @focus == "summary"
      commit
    else
      edit("#{text[...@caret]}\n#{text[@caret..]}", @caret + 1)
    end
  when "\x7f" # Backspace
    edit(text[...@caret - 1] + text[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(text[...@caret] + key + text[@caret..], @caret + 1)
  end
end

def act(action)
  if action.name == :focus
    move_to(action.key)
  else
    commit
  end
end

@client = OSC508::Client.new("commit", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h" # the alternate screen
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    keys = data.start_with?("\e") ? [data] : data.chars
    keys.each { |key| press(key) }
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
