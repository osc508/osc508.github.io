require "io/console"
require "osc508"

COL = 13 # where the field starts
WIDTH = 40 # of the field
HEIGHT = 4

@focus = "description"
@value = ""
@caret = 0 # in the field
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(
      :textbox,
      key: "description",
      label: "Description",
      multiline: true,
      placeholder: "Optional",
      value: @value,
      selection: @focus == "description" ? OSC508::Selection.new(@caret, @caret) : nil,
      actions: [:focus],
      bounds: OSC508::Bounds.new(COL, 0, WIDTH, HEIGHT)
    ),
    OSC508::Element.new(
      :button,
      key: "commit",
      label: "Commit",
      actions: [:click],
      bounds: OSC508::Bounds.new(COL, 5, 10, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "New commit", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def draw
  print "\e[?25l\e[H\e[J"
  draw_at(0, 0, "Description:")
  lines = lines_of(@value)
  HEIGHT.times { |i| draw_at(COL, i, "\e[4m#{lines[i].to_s.ljust(WIDTH)}\e[0m") }
  draw_at(COL, 0, "\e[2;4mOptional\e[0m") if @value.empty?
  style = "\e[7m" if @focus == "commit"
  draw_at(COL, 5, "#{style}[ Commit ]\e[0m")
  draw_at(COL, 7, @status)
  if @focus == "description"
    line, col = position
    draw_at(COL + col, line, "\e[?25h") # shows the cursor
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
  before = lines_of(@value[...@caret])
  [before.size - 1, before.last.length]
end

def move_to(key)
  @focus = key
  @caret = @value.length
end

def move_line(step)
  lines = lines_of(@value)
  line, col = position
  line += step
  return unless line.between?(0, lines.size - 1)

  start = lines.take(line).sum { |other| other.length + 1 }
  @caret = start + [col, lines[line].length].min
end

def edit(text, caret)
  lines = lines_of(text)
  return if lines.size > HEIGHT || lines.any? { |line| line.length >= WIDTH }

  @value = text
  @caret = caret
  @status = ""
end

def commit
  # A real program would run Git.
  @status = "Committed #{@value.empty? ? "without" : "with"} a description"
  @value = ""
  @caret = 0
end

def press(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    move_to(@focus == "commit" ? "description" : "commit")
  elsif @focus == "description"
    type(key)
  elsif [" ", "\r"].include?(key) # Space and Enter
    commit
  end
end

# Handles a key in the field.
def type(key)
  case key
  when "\e[D" # Left
    @caret = [@caret - 1, 0].max
  when "\e[C" # Right
    @caret = [@caret + 1, @value.length].min
  when "\e[A" # Up
    move_line(-1)
  when "\e[B" # Down
    move_line(1)
  when "\r" # Enter
    edit("#{@value[...@caret]}\n#{@value[@caret..]}", @caret + 1)
  when "\x7f" # Backspace
    edit(@value[...@caret - 1] + @value[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(@value[...@caret] + key + @value[@caret..], @caret + 1)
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
