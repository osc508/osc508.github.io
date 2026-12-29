require "io/console"
require "osc508"

TABS = ["Local branches", "Remotes", "Tags"]
COLS = [0, 17, 27] # where each tab starts on the screen
ITEMS = [
  ["main", "login-redirect", "dark-mode"],
  ["origin", "upstream"],
  ["v1.0.0", "v1.1.0", "v2.0.0"]
]

@tab = 0
@current = [0, 0, 0] # the item that the user is on in each tab

# Describes the screen to screen readers. Runs after every frame.
def describe
  tabs = TABS.each_with_index.map do |name, i|
    OSC508::Element.new(
      :tab,
      key: "tab #{i}",
      label: name,
      selected: i == @tab,
      pos: i + 1,
      size: TABS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(COLS[i], 0, name.length + 2, 1)
    )
  end
  options = ITEMS[@tab].each_with_index.map do |item, i|
    OSC508::Element.new(
      :option,
      key: item,
      label: item,
      selected: i == @current[@tab],
      pos: i + 1,
      size: ITEMS[@tab].size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 2, item.length + 2, 1)
    )
  end
  children = [
    OSC508::Element.new(:tablist, key: "tabs", label: "Branches", children: tabs),
    # The list has the tab's name, because the focus never goes to the tab.
    OSC508::Element.new(:listbox, key: TABS[@tab], label: TABS[@tab], children: options)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Repository", children: children)
  OSC508::Tree.new(root, focus: ITEMS[@tab][@current[@tab]])
end

def draw
  print "\e[H\e[J"
  TABS.each_with_index do |name, i|
    style = "\e[7m" if i == @tab
    print "\e[1;#{COLS[i] + 1}H#{style} #{name} \e[0m"
  end
  print "\r\n"
  ITEMS[@tab].each_with_index do |item, i|
    print "\r\n#{i == @current[@tab] ? ">" : " "} #{item}"
  end
  @client.publish(describe) if @client.wanted?
end

def move(step)
  @current[@tab] = (@current[@tab] + step).clamp(0, ITEMS[@tab].size - 1)
end

def act(action)
  if action.key.start_with?("tab ")
    @tab = action.key.delete_prefix("tab ").to_i
  elsif ITEMS[@tab].include?(action.key)
    @current[@tab] = ITEMS[@tab].index(action.key)
  end
end

@client = OSC508::Client.new("branches", on_action: ->(action) { act(action) })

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
    when "[" then @tab = (@tab - 1) % TABS.size
    when "]" then @tab = (@tab + 1) % TABS.size
    when "\e[A" then move(-1) # Up
    when "\e[B" then move(1) # Down
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
