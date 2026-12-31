require "io/console"
require "osc508"

# The versions, with the newest one first. Each note has a text and the notes under it.
VERSIONS = [
  ["Version 2.1", [
    ["Search looks inside attachments", []],
    ["Sync is faster", [["Only changed notes are sent", []], ["Photos wait for Wi-Fi", []]]],
    ["Dark mode follows the system", []]
  ]],
  ["Version 2.0", [
    ["Notes can be pinned", []],
    ["Notes can be exported", [["As Markdown", []], ["As PDF", []]]]
  ]]
]

@current = 0

# An element for text on the screen.
def part(role, text, col, row, **options)
  bounds = OSC508::Bounds.new(col, row, text.length, 1)
  OSC508::Element.new(role, label: text, bounds: bounds, **options)
end

# Describes a list of notes. The notes under a note are a list inside its item.
def list(notes, col, rows)
  items = notes.each_with_index.map do |(text, more), i|
    children = [part(:text, text, col, rows.next)]
    children << list(more, col + 2, rows) if more.any?
    OSC508::Element.new(:listitem, key: text, pos: i + 1, size: notes.size, children: children)
  end
  OSC508::Element.new(:list, children: items)
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  name, notes = VERSIONS[@current]
  heading = part(:heading, name, 0, 0, key: name, level: 1)
  root = OSC508::Element.new(
    :region, key: "notes", label: "Release Notes", children: [heading, list(notes, 2, 2.step)]
  )
  OSC508::Tree.new(root, focus: name)
end

def draw
  name, notes = VERSIONS[@current]
  print "\e[H\e[J\e[1m#{name}\e[0m\r\n\r\n"
  draw_notes(notes, "")
  @client.publish(describe) if @client.wanted?
end

def draw_notes(notes, indent)
  notes.each do |text, more|
    print "#{indent}- #{text}\r\n"
    draw_notes(more, "#{indent}  ")
  end
end

@client = OSC508::Client.new("release-notes")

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
    when "\e[C" then @current = [@current + 1, VERSIONS.size - 1].min # Right
    when "\e[D" then @current = [@current - 1, 0].max # Left
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
