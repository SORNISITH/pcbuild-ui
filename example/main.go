// Demo of pcbuild-ui: go run ./example, then open http://127.0.0.1:8149
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"

	pcbuildui "github.com/SORNISITH/pcbuild-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

type fakePart struct {
	ID       string            `json:"id"`
	Kind     string            `json:"kind"`
	Name     string            `json:"name"`
	Price    int64             `json:"price"`
	Specs    map[string]string `json:"specs"`
	Fits     bool              `json:"fits"`
	Problems []any             `json:"problems"`
}

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	parts := []fakePart{
		{ID: "cpu1", Kind: "cpu", Name: "Ryzen 5 7600", Price: 22900, Specs: map[string]string{"socket": "AM5", "watts": "65"}, Fits: true, Problems: []any{}},
		{ID: "mb1", Kind: "board", Name: "B650M Pro", Price: 14900, Specs: map[string]string{"socket": "AM5", "ram": "DDR5"}, Fits: true, Problems: []any{}},
		{ID: "ram1", Kind: "ram", Name: "16GB DDR5", Price: 6500, Specs: map[string]string{"type": "DDR5", "watts": "5"}, Fits: true, Problems: []any{}},
		{ID: "gpu1", Kind: "gpu", Name: "RTX 4060", Price: 29900, Specs: map[string]string{"length": "242 mm", "watts": "115"}, Fits: true, Problems: []any{}},
		{ID: "case1", Kind: "case", Name: "Compact M-ATX", Price: 5900, Specs: map[string]string{"forms": "Micro-ATX"}, Fits: true, Problems: []any{}},
		{ID: "psu1", Kind: "psu", Name: "550W Bronze", Price: 5500, Specs: map[string]string{"watts": "550"}, Fits: true, Problems: []any{}},
		{ID: "cooler1", Kind: "cooler", Name: "Tower Cooler", Price: 3200, Specs: map[string]string{"sockets": "AM5"}, Fits: true, Problems: []any{}},
		{ID: "ssd1", Kind: "storage", Name: "1TB NVMe", Price: 7500, Specs: map[string]string{"watts": "5"}, Fits: true, Problems: []any{}},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})
	r.GET("/api/pcbuild/parts", func(c *gin.Context) {
		kind := c.Query("kind")
		out := []fakePart{}
		for _, p := range parts {
			if kind == "" || p.Kind == kind {
				out = append(out, p)
			}
		}
		c.JSON(http.StatusOK, out)
	})
	r.POST("/api/pcbuild/check", func(c *gin.Context) {
		var in struct {
			Parts []string `json:"parts"`
		}
		_ = c.ShouldBindJSON(&in)
		var total, watts int64
		for _, id := range in.Parts {
			for _, p := range parts {
				if p.ID == id {
					total += p.Price
					if p.Kind != "psu" && p.Specs["watts"] != "" {
						watts += 65
					}
				}
			}
		}
		c.JSON(http.StatusOK, gin.H{"price": total, "watts": watts, "problems": []any{}})
	})
	check(pcbuildui.New(pcbuildui.Config{Prefix: "/pcbuild"}).Mount(r, "/api/pcbuild"))
	check(r.Run("127.0.0.1:8149"))
}
