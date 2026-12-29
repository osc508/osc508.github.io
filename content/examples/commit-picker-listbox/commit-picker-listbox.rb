require "io/console"
require "osc508"

COMMITS = [
  ["4e0e2c1", "Ada", "Fix login redirect"],
  ["c5ff174", "Sam", "Add dark mode"],
  ["91b3d07", "Ada", "Speed up search"],
  ["e27a6f5", "Kim", "Update the install guide"],
  ["0d48c9b", "Sam", "Remove unused icons"],
  ["7fa15e2", "Kim", "Sort invoices by date"],
  ["b60c83d", "Ada", "Handle empty passwords"],
  ["3c9e7a4", "Sam", "Translate the menu"],
  ["a8d2f16", "Kim", "Cache profile pictures"],
  ["5b71e0c", "Ada", "Create the project"]
]
ROWS = 5 # how many commits fit on the screen

@current = 0
@top = 0 # the first commit on the screen
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  # Only the commits on the screen.
  options = COMMITS[@top, ROWS].each_with_index.map do |(commit, author, message), row|
    OSC508::Element.new(
      :option,
      key: commit,
      label: message,
      description: "#{author}, #{commit}",
      selected: @top + row == @current,
      pos: @top + row + 1,
      size: COMMITS.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, row + 1, 44, 1)
    )
  end
  children = [
    OSC508::Element.new(:listbox, key: "commits", label: "Commits", children: options),
    OSC508::Element.new(:status, key: "status", value: @status)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Commit picker", children: children)
  OSC508::Tree.new(root, focus: COMMITS[@current].first)
end

def draw
  print "\e[H\e[J┌─ Commits ────────────────────────────────┐\r\n"
  COMMITS[@top, ROWS].each_with_index do |(commit, author, message), row|
    marker = @top + row == @current ? ">" : " "
    print "│ #{marker} #{commit} #{author} #{message.ljust(26)} │\r\n"
  end
  print "└──────────────────────────────────────────┘\r\n"
  print @status
  @client.publish(describe) if @client.wanted?
end

def move(to)
  @current = to.clamp(0, COMMITS.size - 1)
  @top = @top.clamp([@current - ROWS + 1, 0].max, @current) # scrolls it into view
end

def pick
  @status = "Checked out #{COMMITS[@current].first}"
end

def act(action)
  move(COMMITS.index { |commit, *| commit == action.key })
  pick
end

@client = OSC508::Client.new("commits", on_action: ->(action) { act(action) })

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
    when "\e[A" then move(@current - 1) # Up
    when "\e[B" then move(@current + 1) # Down
    when "\e[H" then move(0) # Home
    when "\e[F" then move(COMMITS.size - 1) # End
    when "\r" then pick # Enter
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
