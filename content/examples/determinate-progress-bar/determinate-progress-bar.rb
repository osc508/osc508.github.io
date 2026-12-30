require "io/console"
require "osc508"

WIDTH = 40 # of the bar on the screen
GAP = 0.25 # seconds between two frames

@status = ""
@percent = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(
      :button,
      key: "update",
      label: "Update",
      actions: [:click],
      bounds: OSC508::Bounds.new(0, 0, 10, 1)
    ),
    # Says what's happening, but not how far along it is.
    OSC508::Element.new(
      :status,
      key: "status",
      value: @status,
      bounds: OSC508::Bounds.new(0, 2, WIDTH, 1)
    )
  ]
  if @status == "Downloading"
    children << OSC508::Element.new(
      :progressbar,
      key: "download",
      label: "Download",
      num: @percent,
      min: 0,
      max: 100,
      bounds: OSC508::Bounds.new(0, 3, WIDTH, 1)
    )
  end
  root = OSC508::Element.new(:group, key: "root", label: "Updater", children: children)
  OSC508::Tree.new(root, focus: "update")
end

# The bar on the screen.
def bar
  return unless @status == "Downloading"

  full = @percent * WIDTH / 100
  "#{"#" * full}#{"-" * (WIDTH - full)} #{@percent}%"
end

def draw
  print "\e[H\e[J\e[7m[ Update ]\e[0m\r\n\r\n#{@status}\r\n#{bar}"
  @client.publish(describe) if @client.wanted?
end

def update
  return if @status == "Downloading"

  @status = "Downloading"
  @percent = 0
end

# Runs several times a second while there's something to wait for.
def tick
  if @percent < 100
    @percent += 2
  else
    # 100% has been shown for one frame by now, so that it's read out.
    @status = "Update downloaded"
  end
end

# Reads the keyboard in the background, so that the program can also wait for
# something else. It ends with Ctrl+C, and then the client reads what's left.
def read_input(inputs)
  loop do
    data = $stdin.readpartial(4096)
    inputs << data
    break if data.include?("\x03")
  end
end

@client = OSC508::Client.new("updater", on_action: ->(_action) { update })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  inputs = Queue.new
  Thread.new { read_input(inputs) }
  loop do
    draw
    data = inputs.pop(timeout: @status == "Downloading" ? GAP : nil)
    next tick unless data # nothing was typed in that time
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when " ", "\r" then update # Space and Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
