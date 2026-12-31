require "io/console"
require "osc508"

DAYS = {
  "Monday" => 40,
  "Tuesday" => 62,
  "Wednesday" => 55,
  "Thursday" => 84,
  "Friday" => 71,
  "Saturday" => 23,
  "Sunday" => 12
}
SUMMARY = "Most on Thursday, 84. Fewest on Sunday, 12."
TREND = "Response time, down from 180 to 95 ms over the week"
WIDTH = 30

# Everything that the user can move to: the summary, the bars and the small chart below.
STOPS = ["summary", *DAYS.keys, "trend"]
@focus = 0

# Describes the screen to screen readers. Runs after every frame.
def describe
  bars = DAYS.each_with_index.map do |(day, visitors), i|
    OSC508::Element.new(
      :listitem,
      key: day,
      label: "#{day}, #{visitors}",
      pos: i + 1,
      size: DAYS.size,
      bounds: OSC508::Bounds.new(0, i + 2, WIDTH, 1)
    )
  end
  summary = OSC508::Element.new(
    :text,
    key: "summary",
    label: SUMMARY,
    bounds: OSC508::Bounds.new(0, 1, SUMMARY.size, 1)
  )
  chart = OSC508::Element.new(
    :figure,
    key: "chart",
    label: "Visitors this week",
    bounds: OSC508::Bounds.new(0, 0, SUMMARY.size, DAYS.size + 2),
    children: [summary, OSC508::Element.new(:list, key: "bars", children: bars)]
  )
  trend = OSC508::Element.new(
    :image,
    key: "trend",
    label: TREND,
    bounds: OSC508::Bounds.new(0, DAYS.size + 3, WIDTH, 1)
  )
  root = OSC508::Element.new(
    :region, key: "root", label: "Website statistics", children: [chart, trend]
  )
  OSC508::Tree.new(root, focus: STOPS[@focus])
end

def draw
  print "\e[H\e[JVisitors this week\r\n"
  draw_line("summary", SUMMARY)
  DAYS.each do |day, visitors|
    bar = "#" * (visitors / 4)
    draw_line(day, "#{day[..2]}  #{bar.ljust(22)}#{visitors.to_s.rjust(3)}")
  end
  print "\r\n"
  draw_line("trend", "Response time  █▇▇▅▄▂▂  95 ms")
  @client.publish(describe) if @client.wanted?
end

def draw_line(key, text)
  print key == STOPS[@focus] ? "\e[7m#{text}\e[0m\r\n" : "#{text}\r\n"
end

@client = OSC508::Client.new("statistics")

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
    when "\e[A" then @focus = [@focus - 1, 0].max # Up
    when "\e[B" then @focus = [@focus + 1, STOPS.size - 1].min # Down
    when "\e[H" then @focus = 0 # Home
    when "\e[F" then @focus = STOPS.size - 1 # End
    end
  end
ensure
  @client.close(timeout: 0)
  @client.feed($stdin.readpartial(4096)) until @client.drained?
  print "\e[?25h\e[?1049l"
end
