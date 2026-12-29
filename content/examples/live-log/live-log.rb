require "io/console"
require "osc508"

STEPS = [
  "Built in 12 seconds",
  "All 48 tests passed",
  "Uploaded 3 files",
  "Deploy finished"
]
GAP = 3 # seconds between two steps

@log = []
@deploying = false

# Describes the screen to screen readers. Runs after every frame.
def describe
  lines = @log.each_with_index.map do |line, i|
    OSC508::Element.new(
      :text,
      key: "line #{i}",
      label: line,
      bounds: OSC508::Bounds.new(0, i + 2, line.length, 1)
    )
  end
  children = [
    OSC508::Element.new(
      :button,
      key: "deploy",
      label: "Deploy",
      actions: [:click],
      bounds: OSC508::Bounds.new(0, 0, 10, 1)
    ),
    # It isn't live. Each new line is announced by itself instead.
    OSC508::Element.new(:log, key: "log", label: "Progress", children: lines)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Website", children: children)
  OSC508::Tree.new(root, focus: "deploy")
end

def draw
  print "\e[H\e[J\e[7m[ Deploy ]\e[0m\r\n"
  @log.each { |line| print "\r\n#{line}" }
  @client.publish(describe) if @client.wanted?
end

def deploy
  return if @deploying

  @log.clear
  @deploying = true
end

# Runs when a step is done.
def tick
  line = STEPS[@log.size]
  @log << line
  @client.announce(line)
  @deploying = @log.size < STEPS.size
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

@client = OSC508::Client.new("deploy", on_action: ->(_action) { deploy })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  inputs = Queue.new
  Thread.new { read_input(inputs) }
  loop do
    draw
    data = inputs.pop(timeout: @deploying ? GAP : nil)
    next tick unless data # nothing was typed in that time
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when " ", "\r" then deploy # Space and Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
