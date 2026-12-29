require "io/console"
require "osc508"

FILES = ["README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"]

@checked = ["package.json"]
@current = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  options = FILES.each_with_index.map do |file, i|
    OSC508::Element.new(
      :option,
      key: file,
      label: file, # without the brackets around the x
      selected: i == @current, # the option that the user is on
      checked: @checked.include?(file), # whether its box is ticked
      pos: i + 1,
      size: FILES.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 1, file.length + 6, 1)
    )
  end
  root = OSC508::Element.new(
    :listbox, key: "files", label: "Files to commit", children: options
  )
  OSC508::Tree.new(root, focus: FILES[@current])
end

def draw
  print "\e[H\e[JFiles to commit\r\n"
  FILES.each_with_index do |file, i|
    marker = i == @current ? ">" : " "
    mark = @checked.include?(file) ? "x" : " "
    print "#{marker} [#{mark}] #{file}\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

def toggle(file)
  @checked.delete(file) || @checked.push(file)
end

@client = OSC508::Client.new("files", on_action: ->(action) { toggle(action.key) })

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
    when " " then toggle(FILES[@current])
    when "\e[A" then @current = [@current - 1, 0].max # Up
    when "\e[B" then @current = [@current + 1, FILES.size - 1].min # Down
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
