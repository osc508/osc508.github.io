require "io/console"
require "osc508"

SECTIONS = {
  "Appearance" => ["Dark theme", "Compact rows"],
  "Editor" => ["Word wrap", "Line numbers"],
  "Privacy" => ["Crash reports", "Usage statistics"]
}

@on = ["Word wrap"] # the settings that are on, and the sections that are open
@focus = "Appearance"

# What's on the screen: the headings, and the settings in open sections.
def rows
  SECTIONS.flat_map do |section, settings|
    @on.include?(section) ? [section, *settings] : [section]
  end
end

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = SECTIONS.flat_map do |section, settings|
    is_open = @on.include?(section)
    panel = "#{section} settings"
    button = OSC508::Element.new(
      :button,
      key: section,
      label: section, # without the arrow in front of it
      expanded: is_open,
      controls: is_open ? [panel] : [],
      actions: [:click, is_open ? :collapse : :expand],
      bounds: OSC508::Bounds.new(0, rows.index(section) + 1, section.length + 2, 1)
    )
    heading = OSC508::Element.new(
      :heading, key: "#{section} heading", level: 1, children: [button]
    )
    next [heading] unless is_open

    checkboxes = settings.map { |setting| describe_setting(setting) }
    [heading, OSC508::Element.new(:region, key: panel, label: section, children: checkboxes)]
  end
  root = OSC508::Element.new(:group, key: "root", label: "Settings", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def describe_setting(setting)
  OSC508::Element.new(
    :checkbox,
    key: setting,
    label: setting,
    checked: @on.include?(setting),
    actions: [:click],
    bounds: OSC508::Bounds.new(2, rows.index(setting) + 1, setting.length + 4, 1)
  )
end

def draw
  print "\e[H\e[JSettings\r\n"
  rows.each do |row|
    is_on = @on.include?(row)
    if SECTIONS.key?(row)
      indent = ""
      mark = is_on ? "▾" : "▸"
    else
      indent = "  "
      mark = is_on ? "[x]" : "[ ]"
    end
    style = "\e[7m" if row == @focus
    print "#{indent}#{style}#{mark} #{row}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

def move(step)
  shown = rows
  @focus = shown[(shown.index(@focus) + step) % shown.size]
end

# Opens or closes a section, or changes a setting.
def toggle(key)
  @on.delete(key) || @on.push(key)
end

def act(action)
  @focus = action.key
  case action.name
  when :click then toggle(@focus)
  when :expand then @on |= [@focus]
  when :collapse then @on.delete(@focus)
  end
end

@client = OSC508::Client.new("settings", on_action: ->(action) { act(action) })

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
    when " " then toggle(@focus)
    when "\r" then toggle(@focus) if SECTIONS.key?(@focus) # Enter
    when "\t" then move(1)
    when "\e[Z" then move(-1) # Shift+Tab
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
