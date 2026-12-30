require "io/console"
require "osc508"

ITEMS = ["File", "Folder", "Link"]

@item = nil # the current one in the menu, or nil when it's closed
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(
      :button,
      key: "new",
      label: "New",
      expanded: !@item.nil?,
      controls: @item ? ["menu"] : [],
      actions: [:click],
      bounds: OSC508::Bounds.new(0, 0, 9, 1)
    )
  ]
  children << describe_menu if @item
  children << OSC508::Element.new(:status, key: "status", value: @status)
  root = OSC508::Element.new(:group, key: "root", label: "File manager", children: children)
  OSC508::Tree.new(root, focus: @item ? ITEMS[@item] : "new")
end

def describe_menu
  items = ITEMS.each_with_index.map do |label, i|
    OSC508::Element.new(
      :menuitem,
      key: label,
      label: label,
      pos: i + 1,
      size: ITEMS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(1, i + 2, 10, 1)
    )
  end
  OSC508::Element.new(
    :menu,
    key: "menu",
    label: "New",
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(0, 1, 12, ITEMS.size + 2),
    children: items
  )
end

def draw
  print "\e[H\e[J#{highlight("[ New v ]", @item.nil?)}"
  draw_at(0, 7, @status)
  if @item
    draw_at(0, 1, "┌──────────┐")
    ITEMS.each_with_index do |label, i|
      draw_at(0, i + 2, "│#{highlight(" #{label.ljust(9)}", i == @item)}│")
    end
    draw_at(0, ITEMS.size + 2, "└──────────┘")
  end
  # Leaves the terminal's own cursor on the current item, although it's hidden.
  draw_at(2, @item ? @item + 2 : 0, "")
  @client.publish(describe) if @client.wanted?
end

def highlight(text, is_current)
  is_current ? "\e[7m#{text}\e[0m" : text
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

def open_menu(index)
  @item = index
  @status = ""
end

def choose
  @status = "#{ITEMS[@item]} created"
  @item = nil # closes the menu, which moves the focus back to the button
end

def on_key(key)
  if @item.nil?
    case key
    when "\r", " ", "\e[B" then open_menu(0) # Enter, Space and Down
    when "\e[A" then open_menu(ITEMS.size - 1) # Up
    end
  else
    case key
    when "\e[A" then @item = (@item - 1) % ITEMS.size # Up
    when "\e[B" then @item = (@item + 1) % ITEMS.size # Down
    when "\r", " " then choose # Enter and Space
    when "\e" then @item = nil # Escape
    end
  end
end

def on_action(action)
  if action.name == :dismiss
    @item = nil
  elsif action.key == "new"
    @item ? @item = nil : open_menu(0)
  else
    @item = ITEMS.index(action.key)
    choose
  end
end

@client = OSC508::Client.new("files", on_action: ->(action) { on_action(action) })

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
