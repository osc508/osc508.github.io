require "io/console"
require "osc508"

COL = 22 # where the fields start
WIDTH = 30 # of a field
ROWS = { "server" => 0, "password" => 2, "proxy" => 4 }
ERRORS = {
  "server" => "Enter a server",
  "password" => "Enter a password",
  "proxy" => "Enter a proxy server"
}

@focus = "server"
@values = { "server" => "", "password" => "", "proxy" => "" }
@caret = 0 # in the field with the focus
@use_proxy = false
@invalid = [] # the fields that have an error
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    text_field("server", label: "Server", required: true),
    text_field("password", label: "Password", required: true, secret: true),
    OSC508::Element.new(
      :checkbox,
      key: "use-proxy",
      label: "Proxy server",
      checked: @use_proxy,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, ROWS["proxy"], 16, 1)
    ),
    text_field("proxy", labelled_by: ["use-proxy"], disabled: !@use_proxy),
    OSC508::Element.new(
      :button,
      key: "connect",
      label: "Connect",
      actions: [:click],
      bounds: OSC508::Bounds.new(COL, 6, 11, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "New connection", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def text_field(key, **properties)
  unless properties[:secret] # a password never leaves the program
    properties[:value] = @values[key]
    properties[:selection] = OSC508::Selection.new(@caret, @caret) if key == @focus
  end
  OSC508::Element.new(
    :textbox,
    key: key,
    invalid: @invalid.include?(key),
    description: @invalid.include?(key) ? ERRORS[key] : nil,
    actions: enabled?(key) ? [:focus] : [],
    bounds: OSC508::Bounds.new(COL, ROWS[key], WIDTH, 1),
    **properties
  )
end

def draw
  print "\e[?25l\e[H\e[J"
  draw_at(0, ROWS["server"], "Server (required):")
  draw_at(0, ROWS["password"], "Password (required):")
  style = "\e[7m" if @focus == "use-proxy"
  draw_at(0, ROWS["proxy"], "#{style}[#{@use_proxy ? "x" : " "}] Proxy server\e[0m")
  ROWS.each do |key, row|
    text = key == "password" ? "*" * @values[key].length : @values[key]
    style = enabled?(key) ? "\e[4m" : "\e[2;4m"
    draw_at(COL, row, "#{style}#{text.ljust(WIDTH)}\e[0m")
    draw_at(COL, row + 1, ERRORS[key]) if @invalid.include?(key)
  end
  style = @focus == "connect" ? "\e[7m" : ""
  draw_at(COL, 6, "#{style}[ Connect ]\e[0m")
  draw_at(COL, 8, @status)
  draw_at(COL + @caret, ROWS[@focus], "\e[?25h") if ROWS.key?(@focus) # shows the cursor
  @client.publish(describe) if @client.wanted?
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def enabled?(key)
  key != "proxy" || @use_proxy
end

def move_to(key)
  @focus = key
  @caret = @values.fetch(key, "").length
end

# Moves to the next or the previous control, and skips a disabled one.
def move(step)
  keys = %w[server password use-proxy proxy connect].select { |key| enabled?(key) }
  move_to(keys[(keys.index(@focus) + step) % keys.length])
end

def edit(text, caret)
  return if text.length >= WIDTH

  @values[@focus] = text
  @caret = caret
  @invalid.delete(@focus)
  @status = ""
end

# Presses the check box or the button.
def click(key)
  return connect if key == "connect"

  @use_proxy = !@use_proxy
  @invalid.delete("proxy")
  @status = ""
end

def connect
  @invalid = ROWS.keys.select { |key| enabled?(key) && @values[key].empty? }
  if @invalid.any?
    @status = "Not connected: #{@invalid.length} to fix"
    move_to(@invalid.first)
  else
    # A real program would connect to the server.
    @status = "Connected to #{@values["server"]}"
  end
end

def press(key)
  if key == "\t"
    move(1)
  elsif key == "\e[Z" # Shift+Tab
    move(-1)
  elsif !ROWS.key?(@focus)
    click(@focus) if [" ", "\r"].include?(key) # Space and Enter
  elsif key == "\r" # Enter
    connect
  else
    type_in(@values[@focus], key)
  end
end

# Handles a key in a field.
def type_in(value, key)
  case key
  when "\e[D" # Left
    @caret = [@caret - 1, 0].max
  when "\e[C" # Right
    @caret = [@caret + 1, value.length].min
  when "\x7f" # Backspace
    edit(value[...@caret - 1] + value[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(value[...@caret] + key + value[@caret..], @caret + 1)
  end
end

def act(action)
  move_to(action.key)
  click(action.key) if action.name == :click
end

@client = OSC508::Client.new("connect", on_action: ->(action) { act(action) })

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
