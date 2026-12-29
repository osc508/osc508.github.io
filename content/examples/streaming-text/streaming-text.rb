require "io/console"
require "osc508"

REPLY = <<~TEXT.chomp
  The test fails because the session expires too soon. It
  lasts for 30 minutes, and the test moves the clock ahead
  by an hour. I made the session last for two hours.
TEXT
GAP = 0.1 # seconds between two pieces of the reply

@text = "" # what the user is typing
@question = "" # what they sent
@length = 0 # how much of the reply has arrived
@status = ""

# Describes the screen to screen readers. Runs after every frame.
def describe
  conversation = []
  unless @question.empty?
    conversation << OSC508::Element.new(
      :text,
      key: "question",
      label: @question,
      bounds: OSC508::Bounds.new(2, 0, @question.length, 1)
    )
  end
  if @length > 0
    conversation << OSC508::Element.new(
      :text,
      key: "reply",
      label: REPLY[...@length].tr("\n", " "),
      bounds: OSC508::Bounds.new(0, 2, 56, 3)
    )
  end
  children = [
    # It isn't live, because the reply changes all the time.
    OSC508::Element.new(:log, key: "log", label: "Conversation", children: conversation),
    OSC508::Element.new(:status, key: "status", value: @status),
    OSC508::Element.new(
      :textbox,
      key: "message",
      label: "Message",
      value: @text,
      selection: OSC508::Selection.new(@text.length, @text.length),
      bounds: OSC508::Bounds.new(2, 8, 54, 1)
    )
  ]
  root = OSC508::Element.new(:group, key: "root", label: "Assistant", children: children)
  OSC508::Tree.new(root, focus: "message")
end

def draw
  print "\e[H\e[J"
  print "> #{@question}" unless @question.empty?
  reply = REPLY[...@length].gsub("\n", "\r\n")
  print "\e[3H#{reply}\e[7H#{@status}\e[9H> #{@text}"
  @client.publish(describe) if @client.wanted?
end

def press(key)
  case key
  when "\r" then submit # Enter
  when "\x7f" then @text = @text.chop # Backspace
  when /\A[ -~]\z/ then @text += key if @text.length < 50
  end
end

def submit
  return if @text.empty? || @status == "Working"

  @question = @text
  @text = ""
  @length = 0
  @status = "Working"
end

# Runs when a piece of the reply arrives.
def tick
  @length = [@length + 6, REPLY.length].min
  @status = "Reply finished" if @length == REPLY.length
end

# Reads the keyboard in the background, so that the program can also wait for
# something else. It ends with Ctrl+C, and then the client reads what's left.
def read_input(inputs)
  loop do
    data = $stdin.readpartial(4096)
    inputs << data
    break if data.include?("\x03")
  end
end

@client = OSC508::Client.new("assistant")

$stdout.sync = true
$stdin.raw do # passes on each key as soon as it's pressed
  print "\e[?1049h" # the alternate screen
  @client.start
  inputs = Queue.new
  Thread.new { read_input(inputs) }
  loop do
    draw
    data = inputs.pop(timeout: @status == "Working" ? GAP : nil)
    next tick unless data # nothing was typed in that time
    next if @client.feed(data) # a message from the terminal
    break if data.include?("\x03") # Ctrl+C
    next if data.start_with?("\e") # an arrow key

    data.each_char { |key| press(key) }
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?1049l"
end
