require "io/console"
require "osc508"

@running = false

# Describes the screen to screen readers. Runs after every frame.
def describe
  button = OSC508::Element.new(
    :button,
    key: "server", # stays the same when the label changes
    label: label,
    actions: [:click],
    bounds: OSC508::Bounds.new(0, 0, label.length + 4, 1)
  )
  root = OSC508::Element.new(:group, key: "root", label: "Dev server", children: [button])
  OSC508::Tree.new(root, focus: "server")
end

def label
  @running ? "Stop server" : "Start server"
end

def draw
  print "\e[H\e[J\e[7m[ #{label} ]\e[0m\e[1;3H"
  @client.publish(describe) if @client.wanted?
end

def press
  @running = !@running
end

@client = OSC508::Client.new("server", on_action: ->(_action) { press })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h" # the alternate screen
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when " ", "\r" then press # Space and Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?1049l"
end
