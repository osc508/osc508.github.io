require "io/console"
require "osc508"

BUTTONS = ["Done", "Move up", "Move down"]

@tasks = ["Water the plants", "Call Sam", "Book a train"]
@done = ["Call Sam"]
@task = 0 # the current one in the list
@button = 0 # the one in the toolbar that Tab goes to
@in_toolbar = false

# Describes the screen to screen readers. Runs after every frame.
def describe
  children = [
    OSC508::Element.new(:toolbar, key: "toolbar", label: "Task", children: describe_buttons),
    OSC508::Element.new(:listbox, key: "tasks", label: "Tasks", children: describe_tasks)
  ]
  root = OSC508::Element.new(:group, key: "root", label: "To do", children: children)
  OSC508::Tree.new(root, focus: @in_toolbar ? BUTTONS[@button] : @tasks[@task])
end

def describe_buttons
  col = 0
  BUTTONS.map do |label|
    bounds = OSC508::Bounds.new(col, 0, label.length + 4, 1)
    col += label.length + 5
    OSC508::Element.new(
      :button,
      key: label,
      label: label,
      pressed: label == "Done" ? @done.include?(@tasks[@task]) : nil,
      disabled: !enabled?(label),
      actions: enabled?(label) ? [:click] : [],
      bounds: bounds
    )
  end
end

def describe_tasks
  @tasks.each_with_index.map do |label, i|
    OSC508::Element.new(
      :option,
      key: label,
      label: label,
      selected: i == @task,
      checked: @done.include?(label),
      pos: i + 1,
      size: @tasks.size,
      actions: [:click],
      bounds: OSC508::Bounds.new(0, i + 2, label.length + 6, 1)
    )
  end
end

def draw
  print "\e[H\e[J"
  BUTTONS.each_with_index do |label, i|
    colour = enabled?(label) ? "" : "\e[2m"
    highlight = @in_toolbar && i == @button ? "\e[7m" : ""
    mark = label == "Done" && @done.include?(@tasks[@task]) ? "*" : " "
    print "#{colour}#{highlight}[#{mark}#{label}#{mark}]\e[0m "
  end
  print "\r\n\r\n"
  @tasks.each_with_index do |label, i|
    highlight = !@in_toolbar && i == @task ? "\e[7m" : ""
    marker = i == @task ? ">" : " "
    print "#{highlight}#{marker} [#{@done.include?(label) ? "x" : " "}] #{label}\e[0m\r\n"
  end
  @client.publish(describe) if @client.wanted?
end

# The first task can't move up, and the last one can't move down.
def enabled?(label)
  case label
  when "Move up" then @task > 0
  when "Move down" then @task < @tasks.size - 1
  else true
  end
end

def press(label)
  return unless enabled?(label)

  name = @tasks[@task]
  if label == "Done"
    @done.delete(name) || @done << name
  else
    @tasks.delete_at(@task)
    @task += label == "Move up" ? -1 : 1
    @tasks.insert(@task, name)
    # The focus is still on the button, so nothing else says where the task went.
    @client.announce("#{name}, #{@task + 1} of #{@tasks.size}")
  end
end

def on_key(key)
  if ["\t", "\e[Z"].include?(key) # Tab and Shift+Tab
    @in_toolbar = !@in_toolbar
  elsif @in_toolbar
    case key
    when " ", "\r" then press(BUTTONS[@button])
    when "\e[D" then @button = [@button - 1, 0].max # Left
    when "\e[C" then @button = [@button + 1, BUTTONS.size - 1].min # Right
    when "\e[H", "\e[1~" then @button = 0 # Home
    when "\e[F", "\e[4~" then @button = BUTTONS.size - 1 # End
    end
  else
    case key
    when "\e[A" then @task = [@task - 1, 0].max # Up
    when "\e[B" then @task = [@task + 1, @tasks.size - 1].min # Down
    end
  end
end

def on_action(action)
  if (i = @tasks.index(action.key))
    @task = i
    @in_toolbar = false
  else
    press(action.key)
  end
end

@client = OSC508::Client.new("tasks", on_action: method(:on_action))

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h\e[?25l" # the alternate screen, without a cursor
  @client.start
  loop do
    draw
    data = $stdin.readpartial(4096)
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C

    on_key(data)
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
