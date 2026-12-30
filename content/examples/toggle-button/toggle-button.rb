require "io/console"
require "osc508"

STYLES = ["Bold", "Italic", "Underline"]

@on = ["Bold"]
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  col = 0
  buttons = STYLES.map do |style|
    width = style.size + 4
    bounds = OSC508::Bounds.new(col, 1, width, 1)
    col += width + 1
    OSC508::Element.new(
      :button,
      key: style,
      label: style, # without the asterisks
      pressed: @on.include?(style), # also when it's false
      actions: [:click],
      bounds: bounds
    )
  end
  root = OSC508::Element.new(
    :group, key: "formatting", label: "Formatting", children: buttons
  )
  OSC508::Tree.new(root, focus: STYLES[@focus])
end

def draw
  print "\e[H\e[JFormatting\r\n"
  STYLES.each_with_index do |style, i|
    colour = "\e[7m" if i == @focus
    mark = @on.include?(style) ? "*" : " "
    print "#{colour}[#{mark}#{style}#{mark}]\e[0m "
  end
  @client.publish(describe) if @client.wanted?
end

def toggle(style)
  @on.delete(style) || @on.push(style)
end

@client = OSC508::Client.new("formatting", on_action: ->(action) { toggle(action.key) })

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
    when " ", "\r" then toggle(STYLES[@focus])
    when "\t" then @focus = (@focus + 1) % STYLES.size
    when "\e[Z" then @focus = (@focus - 1) % STYLES.size # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
