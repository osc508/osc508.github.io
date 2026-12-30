require "io/console"
require "osc508"

SLIDERS = ["Master", "Music", "Effects"]
STEP = 5
WIDTH = 35

@volume = { "Master" => 80, "Music" => 50, "Effects" => 65 }
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  sliders = SLIDERS.each_with_index.map do |name, i|
    OSC508::Element.new(
      :slider,
      key: name,
      label: name, # without the number
      num: @volume[name],
      min: 0,
      max: 100,
      step: STEP,
      actions: [:increment, :decrement],
      bounds: OSC508::Bounds.new(0, i + 1, WIDTH, 1)
    )
  end
  root = OSC508::Element.new(
    :group, key: "mixer", label: "Volume", children: sliders
  )
  OSC508::Tree.new(root, focus: SLIDERS[@focus])
end

def draw
  print "\e[H\e[JVolume\r\n"
  SLIDERS.each_with_index do |name, i|
    style = "\e[7m" if i == @focus
    filled = @volume[name] / STEP
    bar = "=" * filled + "O" + "-" * (20 - filled)
    print "#{style}#{name.ljust(9)}#{bar} #{@volume[name].to_s.rjust(3)}%\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

def change(name, number)
  @volume[name] = number.clamp(0, 100)
end

def act(action)
  step = action.name == :increment ? STEP : -STEP
  change(action.key, @volume[action.key] + step)
end

@client = OSC508::Client.new("mixer", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal

    name = SLIDERS[@focus]
    case data
    when /\x03/ then break # Ctrl+C
    when "\e[C", "\e[A" then change(name, @volume[name] + STEP) # Right and Up
    when "\e[D", "\e[B" then change(name, @volume[name] - STEP) # Left and Down
    when "\e[H", "\e[1~" then change(name, 0) # Home
    when "\e[F", "\e[4~" then change(name, 100) # End
    when "\t" then @focus = (@focus + 1) % SLIDERS.size
    when "\e[Z" then @focus = (@focus - 1) % SLIDERS.size # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
