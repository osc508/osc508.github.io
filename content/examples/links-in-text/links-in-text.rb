require "io/console"
require "osc508"

# Each paragraph is a link, with the text before and after it and the page that it opens.
PAGES = {
  "Syncing Notes" => [
    ["Notes sync every hour, and you can ", "work offline", " in between.", "Working Offline"],
    ["If two devices changed a note, ", "choose a version", " to keep.", "Choosing A Version"]
  ],
  "Working Offline" => [
    ["Once you're online, ", "sync your notes", " to send your changes.", "Syncing Notes"]
  ],
  "Choosing A Version" => [
    ["Both versions stay until you ", "sync your notes", " again.", "Syncing Notes"]
  ]
}

@page = "Syncing Notes"
@focus = 0 # 0 is the heading, 1 is the first link

# An element for text on the screen.
def part(role, text, col, row, **options)
  bounds = OSC508::Bounds.new(col, row, text.length, 1)
  OSC508::Element.new(role, key: text, label: text, bounds: bounds, **options)
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  paragraphs = PAGES[@page].each_with_index.map do |(before, link, after), i|
    row = i + 2
    parts = [
      part(:text, before, 0, row),
      part(:link, link, before.length, row, actions: [:click]),
      part(:text, after, before.length + link.length, row)
    ]
    OSC508::Element.new(:paragraph, key: "row #{row}", children: parts)
  end
  heading = part(:heading, @page, 0, 0, level: 1)
  root = OSC508::Element.new(
    :region, key: "help", label: "Help", children: [heading, *paragraphs]
  )
  OSC508::Tree.new(root, focus: @focus.zero? ? @page : PAGES[@page][@focus - 1][1])
end

def draw
  print "\e[H\e[J\e[1m#{@page}\e[0m\r\n\r\n"
  PAGES[@page].each.with_index(1) do |(before, link, after), i|
    style = i == @focus ? "\e[7m" : "\e[4m"
    print "#{before}#{style}#{link}\e[0m#{after}\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# Opens the page that a link is for, and moves to its heading.
def follow(name)
  paragraph = PAGES[@page].find { |_, link| link == name }
  @page, @focus = paragraph.last, 0 if paragraph
end

@client = OSC508::Client.new("help", on_action: ->(action) { follow(action.key) })

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal

    links = PAGES[@page]
    case data
    when /\x03/ then break # Ctrl+C
    when "\r" then follow(links[@focus - 1][1]) if @focus > 0
    when "\t" then @focus = @focus % links.size + 1
    when "\e[Z" then @focus = @focus > 1 ? @focus - 1 : links.size # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
