require "io/console"
require "osc508"

COL = 9 # where the field starts
WIDTH = 40 # of the field

@focus = "summary"
@value = ""
@caret = 0 # in the field
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(
      :textbox,
      key: "summary",
      label: "Summary",
      value: @value,
      selection: @focus == "summary" ? OSC508::Selection.new(@caret, @caret) : nil,
      actions: [:focus],
      bounds: OSC508::Bounds.new(COL, 0, WIDTH, 1)
    ),
    OSC508::Element.new(
      :button,
      key: "commit",
      label: "Commit",
      actions: [:click],
      bounds: OSC508::Bounds.new(COL, 2, 10, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "New commit", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def draw
  print "\e[?25l\e[H\e[J"
  draw_at(0, 0, "Summary:")
  draw_at(COL, 0, "\e[4m#{@value.ljust(WIDTH)}\e[0m")
  style = "\e[7m" if @focus == "commit"
  draw_at(COL, 2, "#{style}[ Commit ]\e[0m")
  draw_at(COL, 4, @status)
  draw_at(COL + @caret, 0, "\e[?25h") if @focus == "summary" # shows the cursor
  @client.publish(describe) if @client.wanted?
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def move_to(key)
  @focus = key
  @caret = @value.length
end

def edit(text, caret)
  return if text.length >= WIDTH

  @value = text
  @caret = caret
  @status = ""
end

def commit
  if @value.empty?
    @status = "Enter a summary first"
  else
    # A real program would run Git.
    @status = "Committed: #{@value}"
    @value = ""
    @caret = 0
  end
end

def press(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    move_to(@focus == "commit" ? "summary" : "commit")
  elsif @focus == "summary"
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
  when "\r" # Enter
    commit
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
