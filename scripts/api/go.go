// Lists a package's public API with go/doc. usage: go run go.go <checkout>
package main

import (
	"bytes"
	"encoding/json"
	"go/ast"
	"go/doc"
	"go/parser"
	"go/printer"
	"go/token"
	"os"
	"path/filepath"
	"strings"
)

type member struct {
	Name string `json:"name"`
	Sig  string `json:"sig"`
	Doc  string `json:"doc"`
}
type item struct {
	Name    string   `json:"name"`
	Owner   string   `json:"owner,omitempty"`
	Kind    string   `json:"kind"`
	Sig     string   `json:"sig"`
	Doc     string   `json:"doc"`
	File    string   `json:"file"`
	Line    int      `json:"line"`
	Members []member `json:"members,omitempty"`
}

var fset = token.NewFileSet()
var out []item

func show(n any) string {
	var b bytes.Buffer
	_ = (&printer.Config{Mode: printer.UseSpaces | printer.TabIndent, Tabwidth: 4}).Fprint(&b, fset, n)
	return b.String()
}
func add(i item, p token.Pos) {
	at := fset.Position(p)
	i.File, i.Line = filepath.Base(at.Filename), at.Line
	out = append(out, i)
}
func text(g *ast.CommentGroup) string { return strings.TrimSpace(g.Text()) }
func fn(f *doc.Func, owner string) {
	name, kind := f.Name, "function"
	if f.Recv != "" {
		name, kind = owner+"."+name, "method"
	} else if owner != "" && strings.HasPrefix(name, "New") {
		kind = "constructor"
	}
	d := *f.Decl
	d.Doc, d.Body = nil, nil
	add(item{Name: name, Owner: owner, Kind: kind, Sig: show(&d), Doc: strings.TrimSpace(f.Doc)}, f.Decl.Pos())
}
func values(vs []*doc.Value) (m []member) {
	for _, v := range vs {
		for _, s := range v.Decl.Specs {
			vs := s.(*ast.ValueSpec)
			for _, n := range vs.Names {
				if n.IsExported() {
					c := *vs
					c.Doc, c.Comment = nil, nil
					// Which number a name has doesn't matter to anyone.
					if len(c.Values) == 1 && strings.Contains(show(c.Values[0]), "iota") {
						c.Type, c.Values = nil, nil
					}
					m = append(m, member{n.Name, strings.Join(strings.Fields(show(&c)), " "), text(vs.Doc)})
				}
			}
		}
	}
	return
}
func main() {
	pkgs, err := parser.ParseDir(fset, os.Args[1], func(i os.FileInfo) bool { return !strings.HasSuffix(i.Name(), "_test.go") }, parser.ParseComments)
	if err != nil {
		panic(err)
	}
	p := doc.New(pkgs["osc508"], "github.com/osc508/go", 0)
	for _, f := range p.Funcs {
		fn(f, "")
	}
	for _, v := range p.Vars {
		add(item{Name: "Errors", Kind: "variables", Sig: "", Doc: strings.TrimSpace(v.Doc), Members: values([]*doc.Value{v})}, v.Decl.Pos())
	}
	for _, t := range p.Types {
		spec := t.Decl.Specs[0].(*ast.TypeSpec)
		var ms []member
		if s, ok := spec.Type.(*ast.StructType); ok {
			for _, f := range s.Fields.List {
				d := text(f.Doc)
				for _, n := range f.Names {
					ms = append(ms, member{n.Name, n.Name + " " + show(f.Type), d})
				}
				f.Doc, f.Comment = nil, nil
			}
		}
		ms = append(ms, values(t.Consts)...)
		d := *t.Decl
		d.Doc = nil
		spec.Doc = nil
		add(item{Name: t.Name, Kind: "type", Sig: show(&d), Doc: strings.TrimSpace(t.Doc), Members: ms}, t.Decl.Pos())
		for _, f := range t.Funcs {
			fn(f, t.Name)
		}
		for _, f := range t.Methods {
			fn(f, t.Name)
		}
	}
	e := json.NewEncoder(os.Stdout)
	e.SetEscapeHTML(false)
	e.SetIndent("", " ")
	_ = e.Encode(out)
}
