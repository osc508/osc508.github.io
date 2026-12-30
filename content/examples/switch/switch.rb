require "io/console"
require "osc508"

SETTINGS = ["Line numbers", "Word wrap", "Autosave"]
WIDTH = 23

@on = ["Line numbers"]
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  switches = SETTINGS.each_with_index.map do |setting, i|
    OSC508::Element.new(
      :switch,
      key: setting,
      label: setting, # without "On" or "Off"
      checked: @on.include?(setting),
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 1, WIDTH, 1)
    )
  end
  root = OSC508::Element.new(
    :group, key: "settings", label: "Settings", children: switches
  )
  OSC508::Tree.new(root, focus: SETTINGS[@focus])
end

def draw
  print "\e[H\e[JSettings\r\n"
  SETTINGS.each_with_index do |setting, i|
    style = "\e[7m" if i == @focus
    state = @on.include?(setting) ? "(  O) On " : "(O  ) Off"
    print "#{style}#{setting.ljust(14)}#{state}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

def toggle(setting)
  @on.delete(setting) || @on.push(setting)
end

@client = OSC508::Client.new("settings", on_action: ->(action) { toggle(action.key) })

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
    when " ", "\r" then toggle(SETTINGS[@focus])
    when "\t" then @focus = (@focus + 1) % SETTINGS.size
    when "\e[Z" then @focus = (@focus - 1) % SETTINGS.size # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
