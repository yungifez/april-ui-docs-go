package main

import (
	"testing"

	"go.laravel.com/laraveltest"

	april "github.com/yungifez/april-ui-go"
)

func newClient(t *testing.T) *laraveltest.Client {
	t.Helper()
	return laraveltest.New(t, Options(), laraveltest.Env(map[string]string{"APP_DEBUG": "false"}))
}

func TestEveryDocumentationPageRenders(t *testing.T) {
	client := newClient(t)
	for _, page := range Pages {
		t.Run(page.Slug, func(t *testing.T) {
			client.Get("/docs/" + DocsVersion + "/" + page.Slug).AssertOK().AssertSee(page.Title + " | April UI Go")
		})
	}
}

func TestEveryPreviewRendersInItsFrame(t *testing.T) {
	client := newClient(t)
	for _, name := range PreviewNames() {
		t.Run(name, func(t *testing.T) {
			client.Get("/previews/" + name).AssertOK().AssertSee(`data-preview="` + name + `"`)
		})
	}
}

func TestEveryComponentRouteOpensItsPage(t *testing.T) {
	client := newClient(t)
	for _, name := range april.Components {
		client.Get("/components/" + name).AssertOK()
	}
	client.Get("/components/dialog-header").AssertSee("Dialog | April UI Go")
}

func TestComponentPageShowsPreviewAndTemplateSource(t *testing.T) {
	newClient(t).Get("/docs/" + DocsVersion + "/components/dialog").
		AssertOK().
		AssertSee(`data-preview="dialog-demo"`).
		AssertSee(`data-code="dialog-demo"`).
		AssertSee(`{{template "april::dialog"`)
}

func TestTemplateSyntaxInProseIsPrintedLiterally(t *testing.T) {
	newClient(t).Get("/docs/" + DocsVersion).AssertOK().AssertSee("april::name").AssertSee("(dict ...)}}")
}

func TestEditorAssetsLoadOnlyOnEditorPages(t *testing.T) {
	client := newClient(t)
	client.Get("/docs/" + DocsVersion + "/components/editor").AssertSee("/vendor/april/editor.js")
	client.Get("/docs/" + DocsVersion + "/components/button").AssertDontSee("/vendor/april/editor.js")
}

func TestPreviewDatesCoverEveryOffsetUsedByPreviews(t *testing.T) {
	dates := NewPage("", "", "").Dates
	for _, days := range []string{"-10", "-1", "0", "2", "10", "14"} {
		if dates[days] == "" {
			t.Errorf("missing preview date for offset %s", days)
		}
	}
}
