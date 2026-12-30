# pcbuild-ui: Page for pcbuild-api

**[Example](https://sornisith.github.io/example/pcbuild-ui)**

One page where customers choose the parts of a PC. A drawing of the open case fills up with each part, the list next to it says what does not fit and why. The address holds the whole PC, so it can be sent to a friend.

![PC builder](screenshot.png)

## Configuration

```go
pcbuildapi.Config{UI: pcbuildui.New(pcbuildui.Config{Prefix: "/pcbuild", BuyURL: "/cart/parts"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Prefix` | `string` | `"/pcbuild"` |
| `Title` | `string` | `"Build your PC"` |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"` |
| `Texts` | `map[string]string` | English |
| `Currency` | `string` | `"USD"`, prices in cents; `"KHR"` in riel |
| `BuyURL` | `string` | none = no button; opened with `?parts=ID,ID` |

## Custom

```go
pcbuildui.Config{CSS: ":root{--board:#234f9e;--copper:#e0b64f}", Texts: map[string]string{"Choose": "ជ្រើសរើស"}}

// the page of BuyURL: put the parts in the cart
r.GET("/cart/parts", auth.RequireAuth(), func(c *gin.Context) {
	for _, id := range strings.Split(c.Query("parts"), ",") {
		addToCart(c, id) // the same ID twice = two pieces
	}
	c.Redirect(http.StatusSeeOther, "/shop")
})
```

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
pcbuildui.Config{CSS: themeui.Dracula.CSS()}   // only this one
```

## API

- `pcbuildui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string) error`: called by `pcbuild-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/pcbuild` | the page |
| `GET` | `/pcbuild#cpu=ID&ram=ID&ram=ID` | the page with these parts |
| `GET` | `/pcbuild/web/pcbuild.css` `/pcbuild/web/pcbuild.js` | style and script |

## Limits

- Kinds of parts: `cpu` `board` `cooler` `ram` `gpu` `storage` `psu` `case`. Other kinds are not on the page.
- Colors: `--primary` `--on` buttons and links, `--board` `--copper` drawing, `--bg` `--panel` `--head` areas.
- The drawing shows 4 memory modules and 2 drives.
