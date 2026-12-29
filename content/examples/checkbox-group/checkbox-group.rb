require "io/console"
require "osc508"

OPTIONS = ["Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"]

@checked = ["Follow redirects", "Verify certificates"]
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  checkboxes = OPTIONS.each_with_index.map do |option, i|
    OSC508::Element.new(
      :checkbox,
      key: option,
      label: option, # without the brackets around the x
      checked: @checked.include?(option),
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 1, option.length + 4, 1)
    )
  end
  root = OSC508::Element.new(
    :group, key: "request", label: "Request options", children: checkboxes
  )
  OSC508::Tree.new(root, focus: OPTIONS[@focus])
end

def draw
  print "\e[H\e[JRequest options\r\n"
  OPTIONS.each_with_index do |option, i|
    style = "\e[7m" if i == @focus
    mark = @checked.include?(option) ? "x" : " "
    print "#{style}[#{mark}] #{option}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

def toggle(option)
  @checked.delete(option) || @checked.push(option)
end

@client = OSC508::Client.new("request", on_action: ->(action) { toggle(action.key) })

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
    when " " then toggle(OPTIONS[@focus])
    when "\t" then @focus = (@focus + 1) % OPTIONS.size
    when "\e[Z" then @focus = (@focus - 1) % OPTIONS.size # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
