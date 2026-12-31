require "io/console"
require "osc508"

NOTES = [
  "Book list",
  "Bread recipe",
  "Budget for May",
  "Garden plan",
  "Holiday packing list",
  "Meeting with Sam",
  "Packing for Oslo",
  "Piano practice"
]
COL = 8 # where the field starts
WIDTH = 24 # of the field

@text = ""
@caret = 0 # in the field
@in_list = false # whether the focus is in the list instead of the field
@current = 0 # the note that the focus is on there
@opened = nil

# Describes the screen to screen readers. Runs after every frame.
def describe
  shown = matches
  field = OSC508::Element.new(
    :searchbox,
    key: "search",
    label: "Search",
    value: @text,
    selection: @in_list ? nil : OSC508::Selection.new(@caret, @caret),
    controls: shown.empty? ? [] : ["notes"],
    actions: [:focus],
    bounds: OSC508::Bounds.new(COL, 0, WIDTH, 1)
  )
  children = [field, OSC508::Element.new(:status, key: "status", value: status)]
  unless shown.empty?
    children << OSC508::Element.new(
      :listbox, key: "notes", label: "Notes", children: options(shown)
    )
  end
  root = OSC508::Element.new(:group, key: "root", label: "Notebook", children: children)
  OSC508::Tree.new(root, focus: @in_list ? shown[@current] : "search")
end

def options(shown)
  shown.each_with_index.map do |note, i|
    OSC508::Element.new(
      :option,
      key: note,
      label: note,
      selected: @in_list && i == @current,
      pos: i + 1,
      size: shown.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 3, COL + WIDTH, 1)
    )
  end
end

# The notes that have the text in their name.
def matches
  NOTES.select { |note| note.downcase.include?(@text.downcase) }
end

def status
  return "Opened #{@opened}" if @opened

  case matches.size
  when 0 then "No notes"
  when 1 then "1 note"
  else "#{matches.size} notes"
  end
end

def draw
  print "\e[H\e[JSearch: \e[4m#{@text.ljust(WIDTH)}\e[0m\r\n#{status}\r\n"
  matches.each_with_index do |note, i|
    print @in_list && i == @current ? "\r\n\e[7m> #{note}\e[0m" : "\r\n  #{note}"
  end
  # Leaves the cursor where the focus is.
  print @in_list ? "\e[#{@current + 4};1H" : "\e[1;#{COL + @caret + 1}H"
  @client.publish(describe) if @client.wanted?
end

def edit(text, caret)
  return if text.length >= WIDTH

  @text = text
  @caret = caret
  @current = 0
  @opened = nil
end

def press_in_list(key)
  case key
  when "\e[A" then @current = [@current - 1, 0].max # Up
  when "\e[B" then @current = [@current + 1, matches.size - 1].min # Down
  when "\r" then @opened = matches[@current] # Enter
  when "\t", "\e[Z", "\e", "/" then @in_list = false # Tab, Shift+Tab, Escape
  end
end

def press_in_field(key)
  case key
  when "\t", "\e[Z", "\e[B" then @in_list = matches.any? # Tab, Shift+Tab and Down
  when "\e" then edit("", 0) # Escape
  when "\e[D" then @caret = [@caret - 1, 0].max # Left
  when "\e[C" then @caret = [@caret + 1, @text.length].min # Right
  when "\x7f" # Backspace
    edit(@text[...@caret - 1] + @text[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(@text[...@caret] + key + @text[@caret..], @caret + 1)
  end
end

def act(action)
  @in_list = action.name == :click
  return unless @in_list

  @current = matches.index(action.key)
  @opened = action.key
end

@client = OSC508::Client.new("notebook", on_action: ->(action) { act(action) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h" # the alternate screen
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    keys = data.start_with?("\e") ? [data] : data.chars
    keys.each { |key| @in_list ? press_in_list(key) : press_in_field(key) }
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?1049l"
end
