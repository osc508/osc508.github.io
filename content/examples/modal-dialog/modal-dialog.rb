require "io/console"
require "osc508"

FIELDS = {
  "host" => "Host",
  "port" => "Port",
  "user" => "User",
  "database" => "Database",
  "certificate" => "Certificate"
}
BUTTONS = { "test" => "Test Connection", "add" => "Add", "cancel" => "Cancel" }
BUTTON_COLS = { "test" => 18, "add" => 38, "cancel" => 46 }
TAB_ORDER = FIELDS.keys + BUTTONS.keys
HINT = [
  "For example, /etc/db.pem. Leave it empty",
  "to connect without encryption"
]
WIDTH = 30 # of a field

@connection = "No connections"
@opened = false
@focus = "open"
@values = FIELDS.transform_values { "" }
@caret = 0 # in the field that has the focus
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children =
    if @opened
      [dialog] # and not what's behind it
    else
      bounds = OSC508::Bounds.new(0, 0, @connection.length, 1)
      [
        OSC508::Element.new(:text, key: "connection", label: @connection, bounds: bounds),
        button("open", "Add Connection", 0, 2)
      ]
    end
  root = OSC508::Element.new(
    :group, key: "root", label: "Database client", children: children
  )
  OSC508::Tree.new(root, focus: @focus)
end

def dialog
  OSC508::Element.new(
    :dialog,
    key: "dialog",
    label: "Add Connection",
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(2, 4, 56, 11),
    children: [
      *FIELDS.keys.each_with_index.map { |key, i| field(key, 5 + i) },
      OSC508::Element.new(
        :text,
        key: "hint",
        label: HINT.join(" "),
        bounds: OSC508::Bounds.new(13, 10, 43, 2)
      ),
      OSC508::Element.new(:status, key: "status", value: @status),
      *BUTTONS.map { |key, label| button(key, label, BUTTON_COLS[key], 13) }
    ]
  )
end

def field(key, row)
  OSC508::Element.new(
    :textbox,
    key: key,
    label: FIELDS[key],
    described_by: key == "certificate" ? ["hint"] : [],
    value: @values[key],
    selection: key == @focus ? OSC508::Selection.new(@caret, @caret) : nil,
    actions: [:focus],
    bounds: OSC508::Bounds.new(26, row, WIDTH, 1)
  )
end

def button(key, label, col, row)
  bounds = OSC508::Bounds.new(col, row, label.length + 4, 1)
  OSC508::Element.new(:button, key: key, label: label, actions: [:click], bounds: bounds)
end

def draw
  print "\e[?25l\e[H\e[J#{@connection}"
  draw_button("open", "Add Connection", 0, 2)
  draw_dialog if @opened
  @client.publish(describe) if @client.wanted?
end

def draw_dialog
  draw_at(2, 4, "┌─ Add Connection #{"─" * 37}┐")
  (5..13).each { |row| draw_at(2, row, "│#{" " * 54}│") }
  draw_at(2, 14, "└#{"─" * 54}┘")
  FIELDS.each_with_index do |(key, label), i|
    draw_at(4, 5 + i, "#{label}:".rjust(21))
    draw_at(26, 5 + i, "\e[4m#{@values[key].ljust(WIDTH)}\e[0m")
  end
  draw_at(13, 10, HINT[0])
  draw_at(13, 11, HINT[1])
  draw_at(26, 12, @status)
  BUTTONS.each { |key, label| draw_button(key, label, BUTTON_COLS[key], 13) }
  return unless FIELDS.key?(@focus)

  draw_at(26 + @caret, 5 + TAB_ORDER.index(@focus), "\e[?25h") # shows the cursor
end

def draw_button(key, label, col, row)
  style = "\e[7m" if key == @focus
  draw_at(col, row, "#{style}[ #{label} ]\e[0m")
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def move_to(key)
  @focus = key
  @caret = @values.fetch(key, "").length
end

def click(key)
  case key
  when "test"
    # A real program would connect to the server.
    needed = @values.values_at("host", "port", "user", "database")
    @status = needed.none?(&:empty?) ? "Connection works" : "Connection incomplete"
  when "open"
    @opened = true
    @values = FIELDS.transform_values { "" }
    @status = ""
    move_to("host")
  when "add", "cancel"
    @connection = "Connection: #{@values["host"]}:#{@values["port"]}" if key == "add"
    @opened = false
    move_to("open") # back to the button that opened the dialog
  end
end

def edit(text, caret)
  @values[@focus] = text
  @caret = caret
  @status = ""
end

def press(key)
  if @opened && key == "\e" # Escape
    click("cancel")
  elsif @opened && ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    step = key == "\t" ? 1 : -1
    move_to(TAB_ORDER[(TAB_ORDER.index(@focus) + step) % TAB_ORDER.size])
  elsif FIELDS.key?(@focus)
    type(key)
  elsif [" ", "\r"].include?(key) # Space and Enter
    click(@focus)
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
  when "\x7f" # Backspace
    edit(text[...@caret - 1] + text[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(text[...@caret] + key + text[@caret..], @caret + 1) if text.length < WIDTH - 1
  end
end

def act(action)
  case action.name
  when :dismiss then click("cancel")
  when :focus then move_to(action.key)
  else click(action.key)
  end
end

@client = OSC508::Client.new("database", on_action: ->(action) { act(action) })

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
