require "io/console"
require "osc508"

# The start of The Raven, by Edgar Allan Poe
POEM = [
  "Once upon a midnight dreary, while I pondered, weak and weary,",
  "Over many a quaint and curious volume of forgotten lore—",
  "While I nodded, nearly napping, suddenly there came a tapping,",
  "As of some one gently rapping, rapping at my chamber door.",
  "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
  "Only this and nothing more.”",
  "Ah, distinctly I remember it was in the bleak December;",
  "And each separate dying ember wrought its ghost upon the floor.",
  "Eagerly I wished the morrow;—vainly I had sought to borrow",
  "From my books surcease of sorrow—sorrow for the lost Lenore—",
  "For the rare and radiant maiden whom the angels name Lenore—",
  "Nameless here for evermore.",
  "And the silken, sad, uncertain rustling of each purple curtain",
  "Thrilled me—filled me with fantastic terrors never felt before;",
  "So that now, to still the beating of my heart, I stood repeating",
  "“’Tis some visitor entreating entrance at my chamber door—",
  "Some late visitor entreating entrance at my chamber door;—",
  "This it is and nothing more.”",
  "Presently my soul grew stronger; hesitating then no longer,",
  "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
  "But the fact is I was napping, and so gently you came rapping,",
  "And so faintly you came tapping, tapping at my chamber door,",
  "That I scarce was sure I heard you”—here I opened wide the door;—",
  "Darkness there and nothing more."
]
ROWS = 8 # how many lines fit on the screen
WIDTH = 66
LAST = POEM.size - ROWS # the furthest that it scrolls

@top = 0 # the first line on the screen
@current = 0 # the line that the user is on

# Describes the whole poem to screen readers, with the lines that are out of view.
def describe
  lines = POEM.each_with_index.map do |line, i|
    OSC508::Element.new(
      :text,
      key: "line #{i + 1}",
      label: line,
      actions: [:scroll_into_view],
      # Only a line that's on the screen has a place there.
      bounds: (OSC508::Bounds.new(0, i - @top, WIDTH, 1) if i.between?(@top, @top + ROWS - 1))
    )
  end
  root = OSC508::Element.new(
    :region,
    key: "root",
    label: "The Raven",
    description: "Lines #{@top + 1} to #{@top + ROWS} of #{POEM.size}",
    actions: [:scroll_up, :scroll_down],
    bounds: OSC508::Bounds.new(0, 0, WIDTH, ROWS),
    children: lines
  )
  OSC508::Tree.new(root, focus: "line #{@current + 1}")
end

def draw
  print "\e[H\e[J"
  POEM[@top, ROWS].each_with_index do |line, i|
    print "#{"\e[7m" if @top + i == @current}#{line}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# Scrolls as little as it takes to show a line.
def show(line)
  @top = @top.clamp([line - ROWS + 1, 0].max, line)
end

# Moves the focus this many lines, and scrolls if the new one isn't on the screen.
def move(lines)
  @current = (@current + lines).clamp(0, POEM.size - 1)
  show(@current)
end

# Scrolls this many lines, and keeps the focus on the screen.
def scroll(lines)
  @top = (@top + lines).clamp(0, LAST)
  @current = @current.clamp(@top, @top + ROWS - 1)
end

def press(key)
  case key
  when "\e[A" then move(-1) # Up
  when "\e[B" then move(1) # Down
  when "\e[5~" then move(-ROWS) # Page Up
  when "\e[6~" then move(ROWS) # Page Down
  when "\e[H" then move(-POEM.size) # Home
  when "\e[F" then move(POEM.size) # End
  end
end

def act(action)
  case action.name
  # A screen reader has got to this line. The focus stays where it is.
  when :scroll_into_view then show(action.key.delete_prefix("line ").to_i - 1)
  when :scroll_up then scroll(-ROWS)
  when :scroll_down then scroll(ROWS)
  end
end

@client = OSC508::Client.new("raven", on_action: ->(action) { act(action) })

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
