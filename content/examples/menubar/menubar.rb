require "io/console"
require "osc508"

MENUS = {
  "File" => ["Open", "Rename", "Delete"],
  "Edit" => ["Cut", "Copy", "Paste"],
  "View" => ["Hidden Files", "Sort By Name", "Sort By Size"]
}

@menu = "File" # the current one
@item = nil # the current one in the open menu, or nil when it's closed
@hidden_files = false
@sort = "Sort By Name"
@status = ""

# Items that turn on and off have a role of their own, and so do items that
# belong together, where only one is on at a time.
def role_of(label)
  case label
  when "Hidden Files" then :menuitemcheckbox
  when /^Sort/ then :menuitemradio
  else :menuitem
  end
end

def checked?(label)
  case role_of(label)
  when :menuitemcheckbox then @hidden_files
  when :menuitemradio then label == @sort
  end
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  titles = MENUS.keys.each_with_index.map do |label, i|
    is_open = !@item.nil? && label == @menu
    OSC508::Element.new(
      :menuitem,
      key: label,
      label: label,
      expanded: is_open,
      controls: is_open ? ["#{label} menu"] : [],
      pos: i + 1,
      size: MENUS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(i * 6, 0, 6, 1)
    )
  end
  children = [
    OSC508::Element.new(:menubar, key: "menubar", label: "Main menu", children: titles)
  ]
  children << describe_menu if @item
  children << OSC508::Element.new(:status, key: "status", value: @status)
  root = OSC508::Element.new(:group, key: "root", label: "File manager", children: children)
  OSC508::Tree.new(root, focus: @item || @menu)
end

def describe_menu
  col = MENUS.keys.index(@menu) * 6
  size = MENUS[@menu].size
  items = MENUS[@menu].each_with_index.map do |label, i|
    OSC508::Element.new(
      role_of(label),
      key: label,
      label: label,
      checked: checked?(label),
      pos: i + 1,
      size: size,
      actions: [:click],
      bounds: OSC508::Bounds.new(col + 1, i + 2, 18, 1)
    )
  end
  OSC508::Element.new(
    :menu,
    key: "#{@menu} menu",
    label: @menu,
    actions: [:dismiss],
    bounds: OSC508::Bounds.new(col, 1, 20, size + 2),
    children: items
  )
end

def draw
  print "\e[H\e[J"
  MENUS.each_key { |label| print highlight(" #{label} ", label == @menu) }
  draw_at(0, 7, @status)
  col = MENUS.keys.index(@menu) * 6
  items = MENUS[@menu]
  if @item
    draw_at(col, 1, "┌#{"─" * 18}┐")
    items.each_with_index do |label, i|
      mark = checked?(label) ? "*" : " "
      draw_at(col, i + 2, "│#{highlight(" #{mark} #{label.ljust(15)}", label == @item)}│")
    end
    draw_at(col, items.size + 2, "└#{"─" * 18}┘")
  end
  # Leaves the terminal's own cursor on the current item, although it's hidden.
  draw_at(col + 1, @item ? items.index(@item) + 2 : 0, "")
  @client.publish(describe) if @client.wanted?
end

def highlight(text, is_current)
  is_current ? "\e[7m#{text}\e[0m" : text
end

def draw_at(col, row, text)
  print "\e[#{row + 1};#{col + 1}H#{text}"
end

# Up and down. In a closed menu, down opens it on the first item and up on the last.
def move_item(step)
  items = MENUS[@menu]
  @item =
    if @item
      items[(items.index(@item) + step) % items.size]
    else
      step.positive? ? items.first : items.last
    end
  @status = ""
end

# Left and right. An open menu closes, and the one beside it opens.
def move_menu(step)
  labels = MENUS.keys
  @menu = labels[(labels.index(@menu) + step) % labels.size]
  @item = MENUS[@menu].first if @item
end

def choose
  case role_of(@item)
  when :menuitemcheckbox then @hidden_files = !@hidden_files
  when :menuitemradio then @sort = @item
  end
  result = { nil => "chosen", true => "on", false => "off" }[checked?(@item)]
  @status = "#{@item} #{result}"
  @item = nil # closes the menu
end

def on_key(key)
  case key
  when "\e[A" then move_item(-1) # Up
  when "\e[B" then move_item(1) # Down
  when "\e[C" then move_menu(1) # Right
  when "\e[D" then move_menu(-1) # Left
  when "\e" then @item = nil # Escape
  when "\r", " " then @item ? choose : move_item(1) # Enter and Space
  end
end

def on_action(action)
  if action.name == :dismiss
    @item = nil
  elsif MENUS.key?(action.key)
    is_open = !@item.nil? && action.key == @menu
    @menu = action.key
    @item = is_open ? nil : MENUS[@menu].first
  else
    @item = action.key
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
