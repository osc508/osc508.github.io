# Lists the gem's public API from its type signatures, and the comments in its code. usage: ruby ruby.rb <checkout>
require "json"
require "rbs"

ROOT = File.expand_path(ARGV.fetch(0))
SIGNATURES = "sig/osc508.rbs"
LINES = Dir["lib/**/*.rb", base: ROOT].sort.to_h { |file| [file, File.readlines(File.join(ROOT, file), chomp: true, encoding: "UTF-8")] }

# Where something is defined, and the comment above it.
def defined(pattern, files = LINES.keys)
  file = files.find { |name| LINES[name].any?(pattern) } or raise "Nothing in the code matches #{pattern}"
  line = LINES[file].index { |text| pattern.match?(text) }
  comment = LINES[file][...line].reverse.take_while { |text| text.match?(/^\s*#/) }.reverse
  { doc: comment.map { |text| text.sub(/^\s*# ?/, "") }.join("\n").strip, file: file, line: line + 1 }
end

# What a comment says before its list of fields, and the text for each field in the list.
def split(doc)
  before, *lists = doc.split(/^(?=`\w+`[^\n]*::$)/)
  fields = lists.each_with_object({}) do |entry, all|
    names, text = entry.split("::\n", 2)
    names.scan(/`(\w+)`/) { |(name)| all[name] = text.gsub(/^  /, "").strip }
  end
  [before.to_s.strip, fields]
end

# The signatures have protected methods too, and can't say that they are.
def protected?(place, method)
  before = LINES[place[:file]].drop(place[:line]).take_while { |text| !text.match?(/^\s*def #{Regexp.escape(method.name.to_s)}(?!\w)/) }
  before.reverse.find { |text| text.match?(/^\s*(class|private|protected|public)\b/) }&.strip == "protected"
end

def source(node)
  lines = node.location.source.lines
  # The first line starts where the code does, so the others are indented by more than that.
  indent = " " * node.location.start_column
  lines.map { |line| line.delete_prefix(indent) }.join
end

mod = RBS::Parser.parse_signature(File.read(File.join(ROOT, SIGNATURES), encoding: "UTF-8"))
                 .last.find { |declaration| declaration.is_a?(RBS::AST::Declarations::Module) }
items = []
mod.members.each do |member|
  case member
  when RBS::AST::Declarations::TypeAlias
    doc = member.comment&.string.to_s.strip
    items << { name: member.name.name.to_s, kind: "type", sig: source(member), doc: doc, file: SIGNATURES, line: member.location.start_line }
  when RBS::AST::Members::MethodDefinition
    items << { name: "OSC508.#{member.name}", kind: "function", sig: source(member), **defined(/^\s*def self\.#{member.name}\b/) }
  when RBS::AST::Declarations::Class
    name = member.name.name.to_s
    place = defined(/^\s*(class #{name}\b|#{name} = )/)
    doc, fields = split(place[:doc])
    readers, methods = member.members.partition { |inner| inner.is_a?(RBS::AST::Members::AttrReader) }
    head = "class OSC508::#{name}#{" < #{member.super_class.name}" if member.super_class}"
    methods.reject! { |method| method.name == :inspect || protected?(place, method) }
    makes = methods.select { |method| %i[new initialize].include?(method.name) }
    sig = name == "Client" ? head : [head, *makes.map { |method| source(method).gsub(/^/, "  ") }, "end"].join("\n")
    members = readers.map { |reader| { name: reader.name.to_s, sig: source(reader).delete_prefix("attr_reader "), doc: fields[reader.name.to_s].to_s } }
    items << { name: name, kind: "class", sig: sig, **place, doc: doc, members: members }
    # What a type's own page shows already isn't listed again.
    methods -= makes unless name == "Client"

    methods.each do |method|
      constructor = method.name == :initialize
      items << {
        name: constructor ? "Client.new" : "#{name}#{method.singleton? ? "." : "#"}#{method.name}",
        owner: name,
        kind: constructor ? "constructor" : "method",
        sig: source(method).sub("def initialize:", "def self.new:").sub(/-> void\z/, "-> Client"),
        **defined(/^\s*def #{"self\\." if method.singleton?}#{Regexp.escape(method.name.to_s)}(?!\w)/, [place[:file]])
      }
    end
  end
end
puts JSON.pretty_generate(items)
