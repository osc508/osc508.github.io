require "io/console"
require "osc508"

FIELDS = { "Hours" => 23, "Minutes" => 59 } # with the highest number of each
WIDTH = 13

@values = { "Hours" => 7, "Minutes" => 30 }
@focus = "Hours"

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = FIELDS.each_with_index.map do |(name, highest), i|
    OSC508::Element.new(
      :spinbutton,
      key: name,
      label: name,
      num: @values[name], # a number, so without the zero in "07"
      min: 0,
      max: highest,
      step: 1,
      actions: [:increment, :decrement],
      bounds: OSC508::Bounds.new(0, i + 1, WIDTH, 1)
    )
  end
  root = OSC508::Element.new(:group, key: "alarm", label: "Alarm", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def draw
  print "\e[H\e[JAlarm\r\n"
  @values.each do |name, value|
    style = "\e[7m" if name == @focus
    print format("%s%-9s[%02d]\e[0m\r\n", style, name, value)
  end
  @client.publish(describe) if @client.wanted?
end

# Goes around at both ends: after 59 comes 0.
def change(step)
  @values[@focus] = (@values[@focus] + step) % (FIELDS[@focus] + 1)
end

def act(action)
  @focus = action.key
  change(action.name == :increment ? 1 : -1)
end

@client = OSC508::Client.new("alarm", on_action: ->(action) { act(action) })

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
    when "\t", "\e[Z" then @focus = FIELDS.keys.find { |name| name != @focus } # Tab, Shift+Tab
    when "\e[A" then change(1) # Up
    when "\e[B" then change(-1) # Down
    when "\e[5~" then change(5) # Page Up
    when "\e[6~" then change(-5) # Page Down
    when "\e[H" then @values[@focus] = 0 # Home
    when "\e[F" then @values[@focus] = FIELDS[@focus] # End
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
