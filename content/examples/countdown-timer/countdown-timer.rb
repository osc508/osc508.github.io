require "io/console"
require "osc508"

LENGTH = 20 # seconds
GAP = 1 # seconds between two ticks

@left = LENGTH
@due = nil # when the next tick is, while it's running
@focus = "start"
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    # It isn't live, or the user would hear every second.
    OSC508::Element.new(
      :timer,
      key: "timer",
      label: "Tea",
      value: clock,
      bounds: OSC508::Bounds.new(0, 0, 9, 1)
    ),
    OSC508::Element.new(
      :button,
      key: "start",
      label: @due ? "Pause" : "Start",
      actions: [:click],
      bounds: OSC508::Bounds.new(0, 2, 9, 1)
    ),
    OSC508::Element.new(
      :button,
      key: "reset",
      label: "Reset",
      actions: [:click],
      bounds: OSC508::Bounds.new(10, 2, 9, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Kitchen timer", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

# The time that's left, for the screen.
def clock
  format("%d:%02d", @left / 60, @left % 60)
end

# The time that's left, in words.
def spoken
  @left == 1 ? "1 second left" : "#{@left} seconds left"
end

def draw
  start = "\e[7m" if @focus == "start"
  reset = "\e[7m" if @focus == "reset"
  print "\e[H\e[JTea  #{clock}\r\n\r\n"
  print "#{start}[ #{@due ? "Pause" : "Start"} ]\e[0m "
  print "#{reset}[ Reset ]\e[0m\r\n\r\n#{@status}"
  @client.publish(describe) if @client.wanted?
end

# Runs every second.
def tick
  @left -= 1
  @due += GAP
  @client.announce(spoken) if @left == 10
  return unless @left == 0

  @due = nil
  @status = "Your tea is ready"
end

def press(key)
  if key == "start" && @due
    @due = nil # pauses it
    return
  end
  if key == "reset" || @left == 0
    @left = LENGTH
    @status = ""
  end
  @due = key == "start" ? now + GAP : nil
end

def now
  Process.clock_gettime(Process::CLOCK_MONOTONIC)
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

@client = OSC508::Client.new("tea", on_action: ->(action) { press(action.key) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  inputs = Queue.new
  Thread.new { read_input(inputs) }
  loop do
    draw
    data = inputs.pop(timeout: @due && [@due - now, 0].max)
    next tick unless data # nothing was typed in that time
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when "\t", "\e[Z" then @focus = @focus == "start" ? "reset" : "start" # Tab, Shift+Tab
    when " ", "\r" then press(@focus) # Space and Enter
    when "t" then @client.announce(spoken)
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
