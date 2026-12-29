require "io/console"
require "osc508"

# Each file and folder's name, and the number of the folder it's in.
FILES = [
  ["src", nil],
  ["components", 0],
  ["button.tsx", 1],
  ["menu.tsx", 1],
  ["app.ts", 0],
  ["login.ts", 0],
  ["tests", nil],
  ["login.test.ts", 6],
  ["package.json", nil],
  ["README.md", nil]
]
@is_open = { 0 => false, 1 => false, 6 => false } # the folders

@current = 0
@status = ""

# The files and folders on the screen, which are the ones in open folders.
def rows
  FILES.each_index.select { |i| shown?(i) }
end

def shown?(i)
  folder = FILES[i].last
  folder.nil? || (@is_open[folder] && shown?(folder))
end

def level(i)
  folder = FILES[i].last
  folder ? level(folder) + 1 : 1
end

# Describes what's in a folder. What's in an open folder goes inside its element.
def describe_items(folder = nil)
  inside = FILES.each_index.select { |i| FILES[i].last == folder }
  inside.each_with_index.map do |i, index|
    actions = [:click]
    actions << (@is_open[i] ? :collapse : :expand) if @is_open.key?(i)
    OSC508::Element.new(
      :treeitem,
      key: FILES[i].first,
      label: FILES[i].first,
      expanded: @is_open[i], # nil for a file
      selected: i == @current,
      level: level(i),
      pos: index + 1,
      size: inside.size,
      actions: actions,
      bounds: OSC508::Bounds.new(0, rows.index(i) + 1, 26, 1),
      children: @is_open[i] ? describe_items(i) : []
    )
  end
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(:tree, key: "files", label: "Files", children: describe_items),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "File explorer", children: children)
  OSC508::Tree.new(root, focus: FILES[@current].first)
end

def draw
  print "\e[H\e[J┌─ Files ────────────────┐\r\n"
  rows.each do |i|
    marker = i == @current ? ">" : " "
    icon = { nil => " ", true => "-", false => "+" }[@is_open[i]]
    text = "#{"  " * (level(i) - 1)}#{icon} #{FILES[i].first}"
    print "│ #{marker} #{text.ljust(20)} │\r\n"
  end
  print "└────────────────────────┘\r\n"
  print @status
  @client.publish(describe) if @client.wanted?
end

def move(step)
  @current = rows[(rows.index(@current) + step).clamp(0, rows.size - 1)]
end

def right
  if @is_open[@current]
    move(1) # to the first file in the folder
  elsif @is_open.key?(@current)
    @is_open[@current] = true
  end
end

def left
  if @is_open[@current]
    @is_open[@current] = false
  else
    @current = FILES[@current].last || @current
  end
end

def enter
  if @is_open.key?(@current)
    @is_open[@current] = !@is_open[@current]
  else
    @status = "Opened #{FILES[@current].first}"
  end
end

def act(action)
  @current = FILES.index { |name, _| name == action.key }
  if action.name == :click
    enter
  else
    @is_open[@current] = action.name == :expand
  end
end

@client = OSC508::Client.new("files", on_action: ->(action) { act(action) })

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
    when "\e[A" then move(-1) # Up
    when "\e[B" then move(1) # Down
    when "\e[C" then right # Right
    when "\e[D" then left # Left
    when "\e[H" then move(-FILES.size) # Home
    when "\e[F" then move(FILES.size) # End
    when "\r" then enter # Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
