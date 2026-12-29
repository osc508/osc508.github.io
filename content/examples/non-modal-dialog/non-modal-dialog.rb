require "io/console"
require "osc508"

FILE = <<~TEXT.chomp
  theme = dark
  editor = vim
  diff = vim
  pager = less
TEXT
FILE_WIDTH = 56
FILE_ROWS = 5
FIELDS = { "find" => "Find", "replacement" => "Replace with" }
FIELD_WIDTH = 30
BUTTONS = { "next" => "Find Next", "replace" => "Replace", "close" => "Close" }
BUTTON_COLS = { "next" => 13, "replace" => 27, "close" => 39 }
TAB_ORDER = [*FIELDS.keys, *BUTTONS.keys, "file"] # while the dialog is open

@opened = false
@focus = "file"
@values = { "file" => FILE, "find" => "", "replacement" => "" }
@selections = @values.transform_values { [0, 0] } # the caret is the second number
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  # The file is always here, also while the dialog is open.
  file = OSC508::Element.new(
    :textbox,
    key: "file",
    label: "config.ini",
    multiline: true,
    value: @values["file"],
    selection: OSC508::Selection.new(*@selections["file"]),
    actions: [:focus],
    bounds: OSC508::Bounds.new(0, 0, FILE_WIDTH, FILE_ROWS)
  )
  root = OSC508::Element.new(
    :group, key: "root", label: "Editor", children: @opened ? [file, dialog] : [file]
  )
  OSC508::Tree.new(root, focus: @focus)
end

def dialog
  OSC508::Element.new(
    :dialog,
    key: "dialog",
    label: "Find and Replace",
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(0, 6, 56, 6),
    children: [
      *FIELDS.keys.each_with_index.map { |key, i| field(key, 7 + i) },
      OSC508::Element.new(:status, key: "status", value: @status),
      *BUTTONS.keys.map { |key| button(key) }
    ]
  )
end

def field(key, row)
  OSC508::Element.new(
    :textbox,
    key: key,
    label: FIELDS[key],
    value: @values[key],
    selection: key == @focus ? OSC508::Selection.new(*@selections[key]) : nil,
    actions: [:focus],
    bounds: OSC508::Bounds.new(16, row, FIELD_WIDTH, 1)
  )
end

def button(key)
  OSC508::Element.new(
    :button,
    key: key,
    label: BUTTONS[key],
    actions: [:click],
    bounds: OSC508::Bounds.new(BUTTON_COLS[key], 10, BUTTONS[key].length + 4, 1)
  )
end

def draw
  file = @values["file"]
  from, to = @selections["file"].sort
  file = "#{file[...from]}\e[7m#{file[from...to]}\e[0m#{file[to..]}"
  print "\e[?25l\e[H\e[J#{file.gsub("\n", "\r\n")}"
  @opened ? draw_dialog : draw_at(0, 6, "Ctrl+F: Find and Replace")
  if @values.key?(@focus)
    caret = @selections[@focus].last
    row, col = @focus == "file" ? position(caret) : [7 + TAB_ORDER.index(@focus), 16 + caret]
    draw_at(col, row, "\e[?25h") # shows the cursor
  end
  @client.publish(describe) if @client.wanted?
end

def draw_dialog
  draw_at(0, 6, "┌─ Find and Replace #{"─" * 35}┐")
  (7..10).each { |row| draw_at(0, row, "│#{" " * 54}│") }
  draw_at(0, 11, "└#{"─" * 54}┘")
  FIELDS.each_with_index do |(key, label), i|
    draw_at(2, 7 + i, "#{label}:".rjust(13))
    draw_at(16, 7 + i, "\e[4m#{@values[key].ljust(FIELD_WIDTH)}\e[0m")
  end
  draw_at(2, 9, @status)
  BUTTONS.each do |key, label|
    style = "\e[7m" if key == @focus
    draw_at(BUTTON_COLS[key], 10, "#{style}[ #{label} ]\e[0m")
  end
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

# The row and column of a place in the file.
def position(offset)
  before = @values["file"][...offset]
  [before.count("\n"), before[/[^\n]*\z/].length]
end

def click(key)
  case key
  when "next"
    @status = find_next
  when "replace"
    from, to = @selections["file"].sort
    if from < to && @values["file"][from...to] == @values["find"]
      replace_selection("file", @values["replacement"])
      @status = "Replaced. #{find_next}"
    else
      @status = find_next
    end
  when "close"
    @opened = false
    @focus = "file"
  end
end

# Selects the next match in the file, and returns what to say about it.
def find_next
  file = @values["file"]
  text = @values["find"]
  # From the top again if there are no more.
  start = file.index(text, @selections["file"].max) || file.index(text)
  return "No matches" if text.empty? || !start

  @selections["file"] = [start, start + text.length]
  row, = position(start)
  "Line #{row + 1}: #{file.lines(chomp: true)[row]}"
end

def replace_selection(key, text)
  from, to = @selections[key].sort
  @values[key] = @values[key][...from] + text + @values[key][to..]
  @selections[key] = [from + text.length] * 2
end

def press(key)
  if key == "\x06" # Ctrl+F
    @opened = true
    @status = ""
    @focus = "find"
  elsif @opened && ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    step = key == "\t" ? 1 : -1
    @focus = TAB_ORDER[(TAB_ORDER.index(@focus) + step) % TAB_ORDER.size]
  elsif @focus == "file"
    edit(key)
  elsif key == "\e" # Escape
    click("close")
  elsif FIELDS.key?(@focus)
    key == "\r" ? click("next") : edit(key) # Enter
  elsif [" ", "\r"].include?(key) # Space and Enter
    click(@focus)
  end
end

# Handles a key in the file or in a field.
def edit(key)
  text = @values[@focus]
  caret = @selections[@focus].last
  case key
  when "\e[D" # Left
    @selections[@focus] = [[caret - 1, 0].max] * 2
  when "\e[C" # Right
    @selections[@focus] = [[caret + 1, text.length].min] * 2
  when "\e[A", "\e[B" # Up and Down
    move_line(key == "\e[B" ? 1 : -1) if @focus == "file"
  when "\x7f" # Backspace
    from, to = @selections[@focus].sort
    @selections[@focus] = [[from - 1, 0].max, to] if from == to
    replace_selection(@focus, "")
  when "\r" # Enter
    replace_selection(@focus, "\n") if text.count("\n") < FILE_ROWS - 1
  when /\A[ -~]\z/
    width = @focus == "file" ? FILE_WIDTH : FIELD_WIDTH
    line = text[...caret][/[^\n]*\z/] + text[caret..][/\A[^\n]*/]
    replace_selection(@focus, key) if line.length < width - 1
  end
end

# Moves the caret to another line of the file.
def move_line(step)
  lines = @values["file"].split("\n", -1)
  row, col = position(@selections["file"].last)
  row += step
  return unless row.between?(0, lines.size - 1)

  before = lines.first(row).sum { |line| line.length + 1 }
  @selections["file"] = [before + [col, lines[row].length].min] * 2
end

def act(action)
  case action.name
  when :dismiss then click("close")
  when :focus then @focus = action.key
  else click(action.key)
  end
end

@client = OSC508::Client.new("editor", on_action: ->(action) { act(action) })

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
