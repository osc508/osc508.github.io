require "io/console"
require "osc508"

OPTIONS = ["Typical", "Minimal", "Custom"]

@checked = 0
@on_button = false # or else the focus is on the checked option
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  radios = OPTIONS.each_with_index.map do |option, i|
    OSC508::Element.new(
      :radio,
      key: option,
      label: option, # without the brackets around the *
      checked: i == @checked,
      pos: i + 1,
      size: OPTIONS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 1, option.length + 4, 1)
    )
  end
  children = [
    OSC508::Element.new(:radiogroup, key: "type", label: "Install type", children: radios),
    OSC508::Element.new(
      :button,
      key: "next",
      label: "Next",
      actions: [:click],
      bounds: OSC508::Bounds.new(0, 5, 8, 1)
    ),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Installer", children: children)
  OSC508::Tree.new(root, focus: @on_button ? "next" : OPTIONS[@checked])
end

def draw
  print "\e[H\e[JInstall type\r\n"
  OPTIONS.each_with_index do |option, i|
    style = "\e[7m" if i == @checked && !@on_button
    mark = i == @checked ? "*" : " "
    print "#{style}(#{mark}) #{option}\e[0m\r\n"
  end
  style = "\e[7m" if @on_button
  print "\r\n#{style}[ Next ]\e[0m\r\n\r\n#{@status}"
  print "\e[#{@on_button ? 6 : @checked + 2};2H" # the hidden cursor follows the focus
  @client.publish(describe) if @client.wanted?
end

def check(i)
  @checked = i
  @on_button = false
  @status = ""
end

def go_on
  # A real program would go to the next step.
  @status = "Chosen: #{OPTIONS[@checked]}"
end

# Space does nothing on an option, because the one with the focus is always checked.
def press(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    @on_button = !@on_button
  elsif @on_button
    go_on if [" ", "\r"].include?(key) # Space and Enter
  elsif ["\e[A", "\e[D"].include?(key) # Up and Left
    check((@checked - 1) % OPTIONS.size)
  elsif ["\e[B", "\e[C"].include?(key) # Down and Right
    check((@checked + 1) % OPTIONS.size)
  end
end

def act(action)
  if action.key == "next"
    go_on
  else
    check(OPTIONS.index(action.key))
  end
end

@client = OSC508::Client.new("installer", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    press(data)
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
