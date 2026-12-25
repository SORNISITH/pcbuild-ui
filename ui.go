// Package pcbuildui:
//
//	pcbuildapi.Config{UI: pcbuildui.New(pcbuildui.Config{Prefix: "/pcbuild", BuyURL: "/cart/parts"})}
//
// Routes: GET /pcbuild
// Custom: Config{Title: "Sok Computer", CSS: ":root{--board:#234f9e}", Texts: map[string]string{"Choose": "ជ្រើសរើស"}}
package pcbuildui

import (
	"bytes"
	"embed"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Prefix   string            // "/pcbuild" (default)
	Title    string            // "Build your PC" (default)
	Theme    string            // "auto" (default) | "light" | "dark"
	Scale    float64           // 1 (default), 1.25 is bigger
	CSS      string            // ":root{--primary:#a30}"
	Lang     string            // "en" (default)
	Currency string            // "USD" (default), prices in cents; "KHR" in riel
	BuyURL   string            // "/cart/parts", opened with ?parts=ID,ID; "" -> no button
	Texts    map[string]string // {"Search": "ស្វែងរក"}, English text -> your text
}

// Module [Public]: page where customers choose the parts of a PC.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	or := func(value *string, fallback string) {
		if *value == "" {
			*value = fallback
		}
	}
	or(&config.Prefix, "/pcbuild")
	or(&config.Title, "Build your PC")
	or(&config.Theme, "auto")
	or(&config.Lang, "en")
	or(&config.Currency, "USD")
	if config.Scale == 0 {
		config.Scale = 1
	}
	if config.Texts == nil {
		config.Texts = map[string]string{}
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; api is the address of pcbuild-api.
func (m *Module) Mount(router gin.IRouter, api string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("pcbuild-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("pcbuild-ui: Scale must be 0.5 to 3")
	}
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	for path, mode := range map[string]string{"": "build"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Prefix,
			"Settings": map[string]any{"mode": mode, "api": base + api, "base": base + c.Prefix, "lang": c.Lang, "texts": c.Texts, "currency": c.Currency, "buy": c.BuyURL},
		}); err != nil {
			return fmt.Errorf("pcbuild-ui: %w", err)
		}
		router.GET(c.Prefix+path, func(g *gin.Context) { g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes()) })
	}
	for name, kind := range map[string]string{"pcbuild.css": "text/css; charset=utf-8", "pcbuild.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("pcbuild-ui: %w", err)
		}
		router.GET(c.Prefix+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
