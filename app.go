package main

import (
	"context"
	"embed"
	"encoding/json"
	"html/template"
	"io/fs"
	"slices"
	"strconv"
	"strings"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/view"
	"go.laravel.com/web"

	april "github.com/yungifez/april-ui-go"
)

const DocsVersion = "0.1.0"

var (
	//go:embed all:resources/views
	viewFiles embed.FS
	//go:embed public
	publicFiles embed.FS
	//go:embed resources/content/pages.json
	pagesJSON []byte
	//go:embed resources/content/navigation.json
	navigationJSON []byte
	//go:embed resources/content/code.json
	codeJSON []byte
	//go:embed resources/content/highlights.json
	highlightsJSON []byte
)

type Meta struct {
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Description string `json:"description"`
	View        string `json:"view"`
}

type Group struct {
	Label string `json:"label"`
	Links []Link `json:"links"`
}

type Link struct {
	Text string `json:"text"`
	Href string `json:"href"`
}

type Search struct {
	Title       string
	Description string
	URL         string
}

type Code struct {
	Code  string `json:"code"`
	Title string `json:"title"`
}

// Page is the data every documentation view and preview receives.
type Page struct {
	Title       string
	Description string
	DocsVersion string
	CurrentPath string
	Groups      []Group
	Links       []Link
	SearchIndex []Search
	Dates       map[string]string
	Month       string
	Year        int
	HasEditor   bool
	PreviewName string
	Preview     template.HTML
}

var (
	Pages      = decode[[]Meta](pagesJSON)
	groups     = decode[[]Group](navigationJSON)
	codes      = decode[map[string]Code](codeJSON)
	highlights = decode[map[string]map[string]string](highlightsJSON)
)

func decode[T any](data []byte) T {
	var value T
	if err := json.Unmarshal(data, &value); err != nil {
		panic(err)
	}
	return value
}

// PreviewNames lists the live examples, which are the code entries that
// come from resources/views/previews rather than from the reference text.
func PreviewNames() []string {
	var names []string
	for name := range codes {
		if !strings.HasPrefix(name, "block-") && !strings.HasPrefix(name, "installation-") {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	return names
}

func Options() laravel.Options {
	views, _ := fs.Sub(viewFiles, "resources/views")
	return laravel.Options{
		Packages:  []laravel.Package{april.New(), docsAssets{}},
		Views:     views,
		ViewFuncs: func(context.Context) template.FuncMap { return funcs },
		Routes:    laravel.Routes{Web: routes},
	}
}

type docsAssets struct{}

func (docsAssets) Register(app *laravel.Registrar) error {
	public, _ := fs.Sub(publicFiles, "public")
	app.Assets("docs", public)
	return nil
}

var funcs = template.FuncMap{
	"docsSource": func(name string) string { return codes[name].Code },
	"docsCodeTitle": func(name string) string {
		if title := codes[name].Title; title != "" {
			return title
		}
		return "Component Code"
	},
	"docsHighlight": func(name string, dark bool) template.HTML {
		mode := "light"
		if dark {
			mode = "dark"
		}
		return template.HTML(highlights[name][mode])
	},
	"docsActive": func(href, current string) bool {
		return strings.Trim(href, "/") == strings.Trim(current, "/")
	},
	"docsHasPrefix": strings.HasPrefix,
	"docsAdd":       func(a, b int) int { return a + b },
}

func NewPage(slug, title, description string) Page {
	var links []Link
	for _, group := range groups {
		links = append(links, group.Links...)
	}
	search := make([]Search, 0, len(Pages))
	for _, page := range Pages {
		search = append(search, Search{page.Title, page.Description, "/docs/" + DocsVersion + "/" + page.Slug})
	}
	now := time.Now()
	dates := map[string]string{}
	for _, days := range []int{-365, -30, -10, -1, 0, 1, 2, 7, 10, 14, 30, 365} {
		dates[strconv.Itoa(days)] = now.AddDate(0, 0, days).Format(time.DateOnly)
	}
	return Page{
		Title:       title,
		Description: description,
		DocsVersion: DocsVersion,
		CurrentPath: "/docs/" + DocsVersion + "/" + slug,
		Groups:      groups,
		Links:       links,
		SearchIndex: search,
		Dates:       dates,
		Month:       now.Format("2006-01") + "-01",
		Year:        now.Year(),
		HasEditor:   slug == "components/editor",
	}
}

func find(slug string) Meta {
	for _, page := range Pages {
		if page.Slug == slug {
			return page
		}
	}
	panic("unregistered documentation page: " + slug)
}

func ShowPage(slug string) web.Handler {
	meta := find(slug)
	return func(*web.Request) *web.Response {
		return web.View(meta.View, NewPage(slug, meta.Title, meta.Description))
	}
}

// componentSlug maps a helper component such as dialog-header to the page
// of its parent component.
func componentSlug(name string) string {
	slug := "components/" + name
	parent := ""
	for _, page := range Pages {
		if page.Slug == slug {
			return slug
		}
		if base, ok := strings.CutPrefix(page.Slug, "components/"); ok && strings.HasPrefix(name, base+"-") && len(page.Slug) > len(parent) {
			parent = page.Slug
		}
	}
	if parent == "" {
		return "components/button"
	}
	return parent
}

func ShowPreview(name string) web.Handler {
	return func(r *web.Request) *web.Response {
		page := NewPage("", "Component preview", "")
		page.PreviewName = name
		page.HasEditor = strings.HasPrefix(name, "editor")
		html, err := view.Render(r, "previews."+name, page)
		if err != nil {
			panic(err)
		}
		page.Preview = template.HTML(html)
		return web.View("preview-frame", page)
	}
}

func routes(route *routing.Router, _ *config.Config) {
	route.Get("/", ShowPage("components/button"))
	route.Get("/docs", ShowPage(""))
	route.Get("/docs/"+DocsVersion, ShowPage(""))
	route.Get("/installation", ShowPage("installation"))
	for _, page := range Pages {
		if page.Slug != "" {
			route.Get("/docs/"+DocsVersion+"/"+page.Slug, ShowPage(page.Slug))
		}
	}
	for _, name := range april.Components {
		route.Get("/components/"+name, ShowPage(componentSlug(name)))
	}
	for _, name := range PreviewNames() {
		route.Get("/previews/"+name, ShowPreview(name))
	}
}
