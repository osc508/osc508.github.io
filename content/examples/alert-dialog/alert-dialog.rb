require "io/console"
require "osc508"

@commands = 42
@opened = false
@focus = "open"

# Describes the screen to screen readers. Runs after every frame.
def describe
  children =
    if @opened
      # Only the dialog, and not what's behind it.
      [
        OSC508::Element.new(
          :alertdialog,
          key: "dialog",
          label: "Clear history?",
          described_by: ["message"],
          actions: [:dismiss],
          bounds: OSC508::Bounds.new(2, 4, 30, 5),
          children: [
            text("message", "You can't undo this.", 4, 5),
            button("cancel", "Cancel", 4, 7),
            button("clear", "Clear", 15, 7)
          ]
        )
      ]
    else
      [
        text("count", "#{@commands} commands", 0, 0),
        button("open", "Clear history", 0, 2)
      ]
    end
  root = OSC508::Element.new(:group, key: "root", label: "History", children: children)
  OSC508::Tree.new(root, focus: @focus)
end

def text(key, label, col, row)
  bounds = OSC508::Bounds.new(col, row, label.length, 1)
  OSC508::Element.new(:text, key: key, label: label, bounds: bounds)
end

def button(key, label, col, row)
  bounds = OSC508::Bounds.new(col, row, label.length + 4, 1)
  OSC508::Element.new(:button, key: key, label: label, actions: [:click], bounds: bounds)
end

def draw
  print "\e[H\e[J#{@commands} commands"
  draw_button("open", "Clear history", 0, 2)
  if @opened
    print "\e[5;3H┌─ Clear history? ───────────┐"
    print "\e[6;3H│ You can't undo this.       │"
    print "\e[7;3H│                            │"
    print "\e[8;3H│                            │"
    print "\e[9;3H└────────────────────────────┘"
    draw_button("cancel", "Cancel", 4, 7)
    draw_button("clear", "Clear", 15, 7)
  end
  @client.publish(describe) if @client.wanted?
end

def draw_button(key, label, col, row)
  style = "\e[7m" if key == @focus
  print "\e[#{row + 1};#{col + 1}H#{style}[ #{label} ]\e[0m"
end

def press(key)
  if key == "open"
    @opened = true
    @focus = "cancel"
  else
    @commands = 0 if key == "clear"
    @opened = false
    @focus = "open" # back to the button that opened the dialog
  end
end

def act(action)
  press(action.name == :dismiss ? "cancel" : action.key)
end

@client = OSC508::Client.new("history", on_action: ->(action) { act(action) })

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
    when " ", "\r" then press(@focus) # Space and Enter
    when "\e" then press("cancel") if @opened # Escape
    when "\t", "\e[Z" # Tab and Shift+Tab
      @focus = @focus == "cancel" ? "clear" : "cancel" if @opened
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
