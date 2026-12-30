require "io/console"
require "osc508"

FILES = ["app.ts", "login.ts", "menu.ts"]
# Each item in the menu, with a key that chooses it and what the status says then.
ITEMS = [
  ["Open", "o", "Opened"],
  ["Stage", "s", "Staged"],
  ["Discard", "d", "Discarded"]
]
HINT = "Press m for a menu"

@file = 0 # the current one
@item = nil # the current one in the menu, or nil when it's closed
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  options = FILES.each_with_index.map do |name, i|
    OSC508::Element.new(
      :option,
      key: name,
      label: name,
      selected: i == @file,
      pos: i + 1,
      size: FILES.size,
      actions: [:focus, :show_context_menu],
      bounds: OSC508::Bounds.new(0, i + 1, 24, 1)
    )
  end
  children = [
    OSC508::Element.new(
      :listbox, key: "files", label: "Files", description: HINT, children: options
    )
  ]
  children << describe_menu if @item
  children << OSC508::Element.new(:status, key: "status", value: @status)
  root = OSC508::Element.new(:group, key: "root", label: "Changes", children: children)
  OSC508::Tree.new(root, focus: @item ? ITEMS[@item].first : FILES[@file])
end

def describe_menu
  items = ITEMS.each_with_index.map do |(label, key, _), i|
    OSC508::Element.new(
      :menuitem,
      key: label,
      label: label,
      description: key,
      pos: i + 1,
      size: ITEMS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(7, @file + i + 3, 13, 1)
    )
  end
  OSC508::Element.new(
    :menu,
    key: "menu",
    label: "Actions",
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(6, @file + 2, 15, ITEMS.size + 2),
    children: items
  )
end

def draw
  print "\e[H\e[J┌─ Files ──────────────┐\r\n"
  FILES.each_with_index do |name, i|
    print "│ #{i == @file ? ">" : " "} #{name.ljust(18)} │\r\n"
  end
  print "└──────────────────────┘\r\n"
  print "#{HINT}\r\n#{@status}"
  if @item
    draw_at(6, @file + 2, "┌─────────────┐")
    ITEMS.each_with_index do |(label, key, _), i|
      style = i == @item ? "\e[7m" : ""
      draw_at(6, @file + i + 3, "│#{style} #{label.ljust(10)}#{key} \e[0m│")
    end
    draw_at(6, @file + ITEMS.size + 3, "└─────────────┘")
  end
  # Leaves the terminal's own cursor on the current item, although it's hidden.
  if @item
    draw_at(8, @file + @item + 3, "")
  else
    draw_at(4, @file + 1, "")
  end
  @client.publish(describe) if @client.wanted?
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def move(step)
  if @item
    @item = (@item + step) % ITEMS.size
  else
    @file = (@file + step).clamp(0, FILES.size - 1)
  end
end

def open_menu
  @item = 0
  @status = ""
end

def choose(index)
  @status = "#{ITEMS[index].last} #{FILES[@file]}"
  @item = nil # closes the menu, which moves the focus back to the file
end

def on_key(key)
  index = ITEMS.index { |_, letter, _| letter == key }
  if key == "\e[A" # Up
    move(-1)
  elsif key == "\e[B" # Down
    move(1)
  elsif @item.nil?
    open_menu if key == "m"
  elsif key == "\e" # Escape
    @item = nil
  elsif key == "\r" # Enter
    choose(@item)
  elsif index
    choose(index)
  end
end

def on_action(action)
  case action.name
  when :dismiss
    @item = nil
  when :click
    choose(ITEMS.index { |label, _, _| label == action.key })
  when :show_context_menu
    @file = FILES.index(action.key)
    open_menu
  when :focus
    @file = FILES.index(action.key)
    @item = nil
  end
end

@client = OSC508::Client.new("changes", on_action: ->(action) { on_action(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    on_key(data)
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
