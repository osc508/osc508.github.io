require "io/console"
require "osc508"

def publish(client)
  # #publish
  draw

  if client.wanted?
    files = OSC508::Element.new(
      :listbox,
      key: "files",
      label: "Files",
      children: [
        OSC508::Element.new(:option, key: "file:main.rb", label: "main.rb, modified", selected: true)
      ]
    )
    error = client.publish(OSC508::Tree.new(files, focus: "file:main.rb"))
    log(error) if error
  end
  # #end
end

def suspend(client, editor, path)
  # #suspend
  client.suspend
  system(editor, path)
  client.resume
  # #end
end

def whole(app)
  # #type.client
  client = OSC508::Client.new("myapp", on_demand: app.method(:redraw), on_action: app.method(:act))
  client.start

  app.on_input do |data|
    app.handle_keys(data) unless client.feed(data)
  end

  app.after_draw do
    error = client.publish(app.tree) if client.wanted?
    log(error) if error
  end

  app.run
  client.close
  # #end
end

def new(app)
  # #new
  client = OSC508::Client.new(
    "myapp",
    $stdout,
    on_demand: -> { app.redraw },
    on_action: ->(action) { app.act(action) }
  )
  client.start
  # #end
  client
end

def start(client)
  # #start
  $stdin.raw!
  client.start
  # #end
end

def feed(client)
  # #feed
  data = $stdin.readpartial(4096)
  handle_keys(data) unless client.feed(data)
  # #end
end

def wanted(client)
  # #wanted
  if client.wanted?
    error = client.publish(tree)
    log(error) if error
  end
  # #end
end

def clear(client)
  # #clear
  draw_chart
  client.clear
  # #end
end

def announce(client)
  # #announce
  copy_selection
  client.announce("Copied to clipboard")
  # #end
end

def resume(client)
  # #resume
  client.suspend
  open_editor
  $stdin.raw!
  client.resume
  draw
  # #end
end

def close(client)
  # #close
  client.close
  $stdin.cooked!
  # #end
end

def drained(client)
  # #drained
  client.close(timeout: 0)
  # Stops if nothing arrives for a second.
  until client.drained? || !$stdin.wait_readable(1)
    client.feed($stdin.readpartial(4096))
  end
  # #end
end

def element
  # #type.element
  file = OSC508::Element.new(
    :option,
    key: "file:main.rb",
    label: "main.rb, modified",
    selected: true,
    pos: 212,
    size: 5000,
    actions: [:focus, :click],
    bounds: OSC508::Bounds.new(col: 0, row: 4, cols: 80, rows: 1)
  )
  # #end
  file
end

def connect_list(field, results, selected, pressed_arrow)
  # #connect-list
  field, focus = field.connect_list(results, current: selected, at_item: pressed_arrow)
  tree = OSC508::Tree.new(OSC508::Element.new(:group, children: [field, results]), focus: focus)
  # #end
  tree
end

def split(client, answer)
  # #split-text
  OSC508.split_text(answer).each { |part| client.announce(part) }
  # #end
end

def caret(text, cursor)
  # #caret
  field = OSC508::Element.new(
    :textbox, key: "search", label: "Search", value: text, selection: OSC508::Selection.caret(cursor)
  )
  # #end
  field
end
