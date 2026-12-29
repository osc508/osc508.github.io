require "io/console"
require "osc508"

FILES = %w[
  app.ts config.ts login.css login.test.ts login.ts
  package.json README.md tsconfig.json
]

@text = ""
@caret = 0
@open = false
@current = 0 # the option that Enter chooses
@in_list = false # whether the user has moved to it with the arrow keys

# Describes the screen to screen readers. Runs after every frame.
def describe
  shown = options
  active = shown[@current]

  combobox = OSC508::Element.new(
    :combobox,
    key: "file",
    label: "File",
    value: @text,
    selection: OSC508::Selection.new(@caret, @caret),
    expanded: shown.any?,
    controls: shown.any? ? ["options"] : [],
    active_descendant: active,
    bounds: OSC508::Bounds.new(6, 0, 20, 1)
  )
  children = [combobox, OSC508::Element.new(:status, key: "status", value: status)]
  if shown.any?
    elements = shown.each_with_index.map do |file, i|
      OSC508::Element.new(
        :option,
        key: file,
        label: file,
        selected: file == active,
        pos: i + 1,
        size: shown.size,
        actions: [:click],
        bounds: OSC508::Bounds.new(0, i + 2, 27, 1)
      )
    end
    children << OSC508::Element.new(:listbox, key: "options", label: "File", children: elements)
  end

  root = OSC508::Element.new(:group, key: "root", label: "File finder", children: children)
  OSC508::Tree.new(root, focus: @in_list ? active : "file")
end

def options
  return [] unless @open

  FILES.select { |file| file.downcase.start_with?(@text.downcase) }
end

def status
  return "" unless @open

  case options.size
  when 0 then "No matches"
  when 1 then "1 match"
  else "#{options.size} matches"
  end
end

def draw
  lines = ["File: #{@text}", status]
  options.each_with_index do |file, i|
    lines << (i == @current ? "\e[7m> #{file}\e[0m" : "  #{file}")
  end
  print "\e[H\e[J#{lines.join("\r\n")}\e[1;#{7 + @caret}H"
  @client.publish(describe) if @client.wanted?
end

def choose(file)
  @text = file
  @caret = file.length
  @open = false
  @in_list = false
end

def move(step)
  if options.empty?
    @open = true
    @current = step == 1 ? -1 : 0
  end
  return if options.empty?

  @current = (@current + step) % options.size
  @in_list = true
end

def edit(text, caret)
  @text = text
  @caret = caret
  @open = !text.empty?
  @current = 0
end

def press(key)
  return move(1) if key == "\e[B" # Down
  return move(-1) if key == "\e[A" # Up

  @in_list = false # every other key goes back to the field
  case key
  when "\r" # Enter
    choose(options[@current]) if options.any?
  when "\e" # Escape
    options.any? ? @open = false : edit("", 0)
  when "\e[D" # Left
    @caret = [@caret - 1, 0].max
  when "\e[C" # Right
    @caret = [@caret + 1, @text.length].min
  when "\x7f" # Backspace
    edit(@text[...@caret - 1] + @text[@caret..], @caret - 1) if @caret > 0
  when /\A[ -~]\z/
    edit(@text[...@caret] + key + @text[@caret..], @caret + 1)
  end
end

@client = OSC508::Client.new("file", on_action: ->(action) { choose(action.key) })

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
    keys.each { |key| press(key) }
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?1049l"
end
