require "io/console"
require "osc508"

FILES = {
  "groceries.txt" => ["Oat milk and bread", "Tomatoes", "Dark chocolate"],
  "to-do.txt" => ["Water the plants", "Call Sam", "Book a train to Malmö"],
  "birthdays.txt" => ["Kim, 4 March", "Ada, 19 June", "Sam, 2 November"]
}
NAMES = FILES.keys
TOTAL = 50 # columns for both panes
LEAST = 20 # percent for the left pane
MOST = 80
STEP = 10

@split = 40 # percent for the left pane
@current = 0
@on_splitter = false # whether the focus is on the splitter instead of the list

# Describes the screen to screen readers. Runs after every frame.
def describe
  name = NAMES[@current]
  lines = FILES[name].each_with_index.map do |line, i|
    OSC508::Element.new(:text, key: "line #{i}", label: line)
  end
  children = [
    OSC508::Element.new(:listbox, key: "files", label: "Files", children: options),
    splitter,
    OSC508::Element.new(:group, key: "preview", label: name, children: lines)
  ]
  root = OSC508::Element.new(:region, key: "root", label: "Notes", children: children)
  OSC508::Tree.new(root, focus: @on_splitter ? "splitter" : name)
end

def options
  NAMES.each_with_index.map do |name, i|
    OSC508::Element.new(
      :option,
      key: name,
      label: name, # the whole name, even if the pane is too narrow for it
      selected: i == @current,
      pos: i + 1,
      size: NAMES.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i, columns, 1)
    )
  end
end

def splitter
  OSC508::Element.new(
    :separator,
    key: "splitter",
    label: "Files", # the pane that it makes wider
    num: @split,
    min: LEAST,
    max: MOST,
    step: STEP,
    controls: ["files"],
    actions: [:increment, :decrement],
    bounds: OSC508::Bounds.new(columns, 0, 1, NAMES.size)
  )
end

# The width of the left pane.
def columns
  TOTAL * @split / 100
end

def draw
  print "\e[H\e[J"
  lines = FILES[NAMES[@current]]
  NAMES.each_with_index do |name, i|
    left = fit("#{i == @current ? ">" : " "} #{name}", columns)
    right = fit(lines[i], TOTAL - columns)
    style = "\e[7m" if i == @current && !@on_splitter
    bar = @on_splitter ? "\e[7m│" : "│"
    print "#{style}#{left}\e[0m#{bar}\e[0m #{right}\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# Cuts the text off or adds spaces to it, so that it fills the pane.
def fit(text, cols)
  text[...cols].ljust(cols)
end

def resize(to)
  @split = to.clamp(LEAST, MOST)
end

def press(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    @on_splitter = !@on_splitter
  elsif @on_splitter
    press_on_splitter(key)
  elsif key == "\e[A" # Up
    @current = [@current - 1, 0].max
  elsif key == "\e[B" # Down
    @current = [@current + 1, NAMES.size - 1].min
  end
end

def press_on_splitter(key)
  case key
  when "\e[D" then resize(@split - STEP) # Left
  when "\e[C" then resize(@split + STEP) # Right
  when "\e[H" then resize(LEAST) # Home
  when "\e[F" then resize(MOST) # End
  end
end

def act(action)
  case action.name
  when :increment then resize(@split + STEP)
  when :decrement then resize(@split - STEP)
  else @current = NAMES.index(action.key)
  end
end

@client = OSC508::Client.new("notes", on_action: ->(action) { act(action) })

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
