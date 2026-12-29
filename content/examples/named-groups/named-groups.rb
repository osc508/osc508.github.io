require "io/console"
require "osc508"

CONTAINERS = ["Website", "Backend"]
KEYS = ["website stop", "website pause", "backend stop", "backend pause"]

@halted = [false] * 4 # whether each button's container is stopped, or paused
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  groups = CONTAINERS.each_with_index.map do |container, i|
    OSC508::Element.new(
      :group,
      key: container,
      label: container, # the panel's title, without its border
      children: [button(i * 2), button(i * 2 + 1)],
      bounds: OSC508::Bounds.new(0, i * 3, 27, 3)
    )
  end
  root = OSC508::Element.new(:group, key: "root", label: "Containers", children: groups)
  OSC508::Tree.new(root, focus: KEYS[@focus])
end

def button(i)
  OSC508::Element.new(
    :button,
    key: KEYS[i],
    # Not every screen reader says which group the button is in.
    label: "#{text(i)} #{CONTAINERS[i / 2].downcase}",
    actions: [:click],
    bounds: OSC508::Bounds.new(2 + i % 2 * 12, i / 2 * 3 + 1, text(i).length + 4, 1)
  )
end

# What's on the button.
def text(i)
  if i.even?
    @halted[i] ? "Start" : "Stop"
  else
    @halted[i] ? "Resume" : "Pause"
  end
end

def draw
  print "\e[H\e[J"
  CONTAINERS.each do |container|
    print "┌─ #{container} ───────────────┐\r\n"
    print "│                         │\r\n"
    print "└─────────────────────────┘\r\n"
  end
  4.times do |i|
    style = "\e[7m" if i == @focus
    print "\e[#{i / 2 * 3 + 2};#{i % 2 * 12 + 3}H#{style}[ #{text(i)} ]\e[0m"
  end
  @client.publish(describe) if @client.wanted?
end

def press(i)
  @halted[i] = !@halted[i]
end

@client = OSC508::Client.new(
  "containers", on_action: ->(action) { press(KEYS.index(action.key)) }
)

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
    when " ", "\r" then press(@focus) # Space and Enter
    when "\t" then @focus = (@focus + 1) % 4
    when "\e[Z" then @focus = (@focus - 1) % 4 # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
