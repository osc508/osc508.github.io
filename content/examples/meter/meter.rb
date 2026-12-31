require "io/console"
require "osc508"

METERS = ["CPU", "Memory", "Disk"]
# A real program would ask the system for these. Each line is one reading.
READINGS = [
  [30, 72, 55],
  [45, 81, 55],
  [38, 92, 56],
  [60, 94, 56],
  [35, 78, 56]
]
GAP = 3 # seconds between two readings
HIGH = 90
WIDTH = 33

@reading = 0
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = METERS.each_with_index.map do |name, i|
    OSC508::Element.new(
      :meter,
      key: name,
      label: name, # without the number
      description: high?(i) ? "Almost full" : nil, # it's red on the screen
      num: READINGS[@reading][i],
      min: 0,
      max: 100,
      bounds: OSC508::Bounds.new(0, i + 1, WIDTH, 1)
    )
  end
  children << OSC508::Element.new(:status, key: "status", value: status)
  root = OSC508::Element.new(:group, key: "root", label: "Server", children: children)
  OSC508::Tree.new(root, focus: METERS[@focus])
end

def high?(i)
  READINGS[@reading][i] >= HIGH
end

def status
  i = METERS.each_index.find { |i| high?(i) }
  i ? "#{METERS[i]} is almost full" : ""
end

def draw
  print "\e[H\e[JServer\r\n"
  METERS.each_with_index do |name, i|
    number = READINGS[@reading][i]
    bar = "#" * (number / 5) + "-" * (20 - number / 5)
    style = "#{"\e[7m" if i == @focus}#{"\e[31m" if high?(i)}"
    print "#{style}#{name.ljust(8)}#{bar} #{number.to_s.rjust(3)}%\e[0m\r\n"
  end
  print "\r\n#{status}"
  @client.publish(describe) if @client.wanted?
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

def now
  Process.clock_gettime(Process::CLOCK_MONOTONIC)
end

@client = OSC508::Client.new("monitor")

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  inputs = Queue.new
  Thread.new { read_input(inputs) }
  due = now + GAP # when the next reading is
  loop do
    draw
    data = inputs.pop(timeout: [due - now, 0].max)
    unless data # nothing was typed in that time
      @reading = (@reading + 1) % READINGS.size
      due += GAP
      next
    end
    next if @client.feed(data) # a message from the terminal

    case data
    when /\x03/ then break # Ctrl+C
    when "\e[A" then @focus = [@focus - 1, 0].max # Up
    when "\e[B" then @focus = [@focus + 1, METERS.size - 1].min # Down
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
