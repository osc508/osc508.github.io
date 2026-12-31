require "io/console"
require "osc508"

TABS = ["General", "Display", "Sound"]
COLS = [0, 10, 20] # where each tab starts on the screen
OPTIONS = [
  ["Save when I leave", "Check spelling"],
  ["Line numbers", "Wrap long lines"],
  ["Ring the bell", "Typing sounds"]
]

@tab = 0
@focus = "General" # a tab or an option
@checked = ["Save when I leave", "Line numbers"]

# Describes the screen to screen readers. Runs after every frame.
def describe
  tabs = TABS.each_with_index.map do |name, i|
    OSC508::Element.new(
      :tab,
      key: name,
      label: name,
      selected: i == @tab,
      pos: i + 1,
      size: TABS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(COLS[i], 0, name.length + 2, 1)
    )
  end
  options = OPTIONS[@tab].each_with_index.map do |option, i|
    OSC508::Element.new(
      :checkbox,
      key: option,
      label: option,
      checked: @checked.include?(option),
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 2, option.length + 4, 1)
    )
  end
  children = [
    OSC508::Element.new(:tablist, key: "tabs", label: "Settings", children: tabs),
    # Only the panel that's on the screen is in the tree.
    OSC508::Element.new(:tabpanel, key: "panel #{@tab}", label: TABS[@tab], children: options)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Notebook", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def draw
  print "\e[H\e[J"
  TABS.each_with_index do |name, i|
    text = i == @tab ? "[#{name}]" : " #{name} "
    print "\e[1;#{COLS[i] + 1}H#{style(name)}#{text}\e[0m"
  end
  print "\r\n"
  OPTIONS[@tab].each do |option|
    mark = @checked.include?(option) ? "x" : " "
    print "\r\n#{style(option)}[#{mark}] #{option}\e[0m"
  end
  @client.publish(describe) if @client.wanted?
end

def style(key)
  "\e[7m" if key == @focus
end

def press(key)
  on_tabs = TABS.include?(@focus)
  case key
  when "\t" then move(1)
  when "\e[Z" then move(-1) # Shift+Tab
  when "\e[D" then show(@tab - 1) if on_tabs # Left
  when "\e[C" then show(@tab + 1) if on_tabs # Right
  when " " then toggle unless on_tabs
  end
end

def move(step)
  stops = [TABS[@tab], *OPTIONS[@tab]]
  @focus = stops[(stops.index(@focus) + step) % stops.size]
end

def show(i)
  @tab = i % TABS.size
  @focus = TABS[@tab]
end

def toggle
  @checked.delete(@focus) || @checked.push(@focus)
end

def act(action)
  if TABS.include?(action.key)
    show(TABS.index(action.key))
  elsif OPTIONS[@tab].include?(action.key)
    @focus = action.key
    toggle
  end
end

@client = OSC508::Client.new("settings", on_action: ->(action) { act(action) })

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
