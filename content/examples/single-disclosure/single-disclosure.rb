require "io/console"
require "osc508"

OUTPUT = ["24 tests passed", "1 test failed: login redirect"]

@is_open = false

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(
      :button,
      key: "call",
      label: "Ran npm test", # without the arrow in front of it
      expanded: @is_open,
      controls: @is_open ? ["output"] : [],
      actions: [:click, @is_open ? :collapse : :expand],
      bounds: OSC508::Bounds.new(0, 0, 14, 1)
    )
  ]
  if @is_open
    lines = OUTPUT.each_with_index.map do |line, i|
      bounds = OSC508::Bounds.new(2, i + 1, line.length, 1)
      OSC508::Element.new(:text, key: line, label: line, bounds: bounds)
    end
    children << OSC508::Element.new(:group, key: "output", label: "Output", children: lines)
  end
  root = OSC508::Element.new(:group, key: "root", label: "Coding agent", children: children)
  OSC508::Tree.new(root, focus: "call")
end

def draw
  print "\e[H\e[J\e[7m#{@is_open ? "▾" : "▸"} Ran npm test\e[0m\r\n"
  OUTPUT.each { |line| print "  #{line}\r\n" } if @is_open
  @client.publish(describe) if @client.wanted?
end

def toggle
  @is_open = !@is_open
end

def act(action)
  if action.name == :click
    toggle
  else
    @is_open = action.name == :expand
  end
end

@client = OSC508::Client.new("agent", on_action: ->(action) { act(action) })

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
    when " ", "\r" then toggle # Space and Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
