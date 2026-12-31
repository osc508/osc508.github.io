require "io/console"
require "osc508"

# Each button, with its tooltip and what it says when it's done.
BUTTONS = [
  ["Fetch", "Gets new commits, but leaves your files alone", "Fetched"],
  ["Pull", "Gets new commits and adds them to your branch", "Pulled"],
  ["Push", "Sends your commits to the server", "Pushed"]
]

@focus = 0
@open = true # whether the tooltip of the button with the focus is showing
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = BUTTONS.each_with_index.flat_map do |(label, tooltip), i|
    has_tooltip = @open && i == @focus
    button = OSC508::Element.new(
      :button,
      key: label,
      label: label,
      described_by: has_tooltip ? ["tooltip"] : [],
      actions: [:click],
      bounds: OSC508::Bounds.new(left(i), 0, label.length + 4, 1)
    )
    has_tooltip ? [button, describe_tooltip(tooltip)] : [button]
  end
  children << OSC508::Element.new(:status, key: "status", value: @status)
  root = OSC508::Element.new(:group, key: "root", label: "Repository", children: children)
  OSC508::Tree.new(root, focus: BUTTONS[@focus].first) # never the tooltip
end

def describe_tooltip(tooltip)
  OSC508::Element.new(
    :tooltip,
    key: "tooltip",
    label: tooltip,
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(left(@focus), 1, tooltip.length + 4, 3)
  )
end

# The column that a button starts in, and its tooltip too.
def left(i)
  BUTTONS.take(i).sum { |label,| label.length + 5 }
end

def draw
  print "\e[H\e[J"
  BUTTONS.each_with_index do |(label), i|
    print "#{"\e[7m" if i == @focus}[ #{label} ]\e[0m "
  end
  if @open
    tooltip = BUTTONS[@focus][1]
    line = "─" * (tooltip.length + 2)
    draw_at(left(@focus), 1, "┌#{line}┐")
    draw_at(left(@focus), 2, "│ #{tooltip} │")
    draw_at(left(@focus), 3, "└#{line}┘")
  end
  draw_at(0, 5, @status)
  @client.publish(describe) if @client.wanted?
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def move(step)
  @focus = (@focus + step) % BUTTONS.size
  @open = true
end

def press(i)
  @status = BUTTONS[i].last # a real program would run Git here
end

def on_key(key)
  case key
  when "\t" then move(1)
  when "\e[Z" then move(-1) # Shift+Tab
  when "\e" then @open = false # Escape
  when " ", "\r" then press(@focus)
  end
end

def on_action(action)
  if action.name == :dismiss
    @open = false
  else
    press(BUTTONS.index { |label,| label == action.key })
  end
end

@client = OSC508::Client.new("repository", on_action: method(:on_action))

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    on_key(data)
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
