const S = JSON.parse(document.getElementById("settings").textContent)
const $ = (id) => document.getElementById(id)
// Numbers stay: Texts {"The file has # pages": "..."} fits every number.
const t = (text) => {
  if (S.texts[text]) return S.texts[text]
  const numbers = text.match(/\d+/g) || [], found = S.texts[text.replace(/\d+/g, "#")]
  return found ? found.replace(/#/g, () => numbers.shift()) : text
}
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = document.querySelector("dialog[open] .error") || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }

async function api(method, path, body) {
  const form = body instanceof FormData
  let r
  try {
    r = await fetch(S.api + path, { method, headers: form ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" }, body: form ? body : body && JSON.stringify(body) })
  } catch { throw new Error("No connection, try again.") }
  if (r.ok && !(r.headers.get("Content-Type") || "").includes("json")) return r.blob()
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { location.href = S.login; throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const kind = e.tagName == "FORM" ? "submit" : e.tagName == "INPUT" ? "change" : "click"
  e.addEventListener(kind, async (event) => {
    event.preventDefault()
    const button = e.tagName == "FORM" ? e.querySelector(".main") : e
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
}

const whole = ["KHR", "VND", "JPY", "KRW"].includes(S.currency) ? 1 : 100
const money = (n) => new Intl.NumberFormat(S.lang, { style: "currency", currency: S.currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole == 1 ? 0 : 2, maximumFractionDigits: whole == 1 ? 0 : 2 }).format(n / whole)
// kind, name, more than one
const kinds = [["cpu", "Processor"], ["board", "Mainboard"], ["cooler", "Cooler"], ["ram", "Memory", true], ["gpu", "Graphics card"], ["storage", "Storage", true], ["psu", "Power supply"], ["case", "Case"]]
const names = Object.fromEntries(kinds)
let chosen = {}, open = "", turn = 0 // chosen: kind -> parts
const all = (without) => kinds.flatMap(([kind]) => kind == without ? [] : chosen[kind] || [])
const ids = (parts) => parts.map((p) => p.id)

// The address holds the build: #cpu=1&ram=5&ram=5
const save = () => history.replaceState(null, "", "#" + new URLSearchParams(kinds.flatMap(([kind]) => (chosen[kind] || []).map((p) => [kind, p.id]))))
async function restore() {
  const wanted = [...new URLSearchParams(location.hash.slice(1))].filter(([kind]) => names[kind])
  const lists = Object.fromEntries(await Promise.all([...new Set(wanted.map(([kind]) => kind))].map(async (kind) => [kind, await api("GET", "/parts?kind=" + kind)])))
  chosen = {}
  for (const [kind, id] of wanted.slice(0, 30)) { const p = lists[kind].find((p) => p.id == id); if (p) (chosen[kind] ||= []).push(p) }
}

async function show() {
  const now = ++turn, result = await api("POST", "/check", { parts: ids(all()) })
  if (now != turn) return
  const bad = new Set(result.problems.filter((p) => p.sure).flatMap((p) => p.parts))
  $("slots").replaceChildren(...kinds.map(([kind, name, many]) => {
    const li = make("li"), h = make("h2", t(name)), parts = chosen[kind] || []
    li.className = open == kind ? "open" : ""
    li.append(h)
    parts.forEach((p, i) => {
      const row = make("p", null, "part" + (bad.has(p.id) ? " bad" : "")), x = make("button", t("Remove"))
      x.type = "button"
      x.setAttribute("aria-label", t("Remove") + " " + p.name)
      x.onclick = () => { parts.splice(i, 1); change() }
      row.append(make("span", p.name), make("b", money(p.price)), x)
      li.append(row)
    })
    const b = make("button", t(!parts.length ? "Choose" : many ? "Add another" : "Change"), "pick")
    b.type = "button"
    b.setAttribute("aria-expanded", open == kind)
    b.setAttribute("aria-label", b.textContent + ": " + t(name))
    b.onclick = () => { open = open == kind ? "" : kind; show().catch((error) => say(error.message)) }
    li.append(b)
    if (open == kind) li.append(options(kind, many))
    return li
  }))
  for (const g of document.querySelectorAll("#pc [data-kind]")) {
    const parts = chosen[g.dataset.kind] || [], n = Number(g.dataset.n || 0)
    g.classList.toggle("in", parts.length > n)
    g.classList.toggle("bad", parts.length > n && parts.some((p) => bad.has(p.id)))
  }
  $("problems").replaceChildren(...result.problems.map((p) => make("li", sentence(p), p.sure ? "" : "unsure")))
  const count = all().length, psu = chosen.psu?.[0]?.specs?.watts, missing = kinds.filter(([kind]) => !chosen[kind]?.length && kind != "gpu" && kind != "cooler").map(([, name]) => t(name))
  $("fits").textContent = !count ? t("Choose a part to start.") : bad.size ? t("These parts do not fit together.") : result.problems.length ? t("Ask the shop before you buy.") : missing.length ? t("Fits so far. Still missing:") + " " + missing.join(", ") : t("Everything fits.")
  $("fits").className = !count ? "" : bad.size ? "bad" : result.problems.length ? "ask" : missing.length ? "" : "ok"
  $("count").textContent = kinds.filter(([kind]) => chosen[kind]?.length).length + " / " + kinds.length
  $("total").textContent = money(result.price)
  const watts = parseFloat(psu) || 0
  $("need").textContent = result.watts + " W"
  $("have").textContent = watts ? "/ " + watts + " W" : ""
  $("bar").max = watts || result.watts * 1.6 || 1; $("bar").value = result.watts
  $("bar").className = watts && result.watts > watts ? "over" : ""
  $("buy").hidden = !S.buy || !count || bad.size > 0
  if (S.buy) $("buy").href = S.buy + (S.buy.includes("?") ? "&" : "?") + "parts=" + ids(all()).map(encodeURIComponent).join(",")
  $("share").hidden = !count
}
const sentence = (p) => { const text = t(p.message); return text[0].toUpperCase() + text.slice(1) }

function options(kind, many) {
  const box = make("div", null, "options")
  box.append(make("p", t("Loading"), "wait"))
  const with_ = new URLSearchParams([["kind", kind], ...ids(all(many ? "" : kind)).map((id) => ["with", id])])
  api("GET", "/parts?" + with_).then((parts) => {
    parts.sort((a, b) => b.fits - a.fits || a.price - b.price)
    box.replaceChildren(...(parts.length ? parts.map((p) => {
      const b = make("button", null, p.fits ? "" : "no"), why = p.problems[0], specs = Object.values(p.specs || {}).slice(0, 4).join(", ")
      b.type = "button"
      b.append(make("span", p.name), make("b", money(p.price)), make("small", why ? sentence(why) : specs))
      b.onclick = () => { chosen[kind] = many ? [...(chosen[kind] || []), p] : [p]; open = many ? kind : ""; change() }
      return b
    }) : [make("p", t("Nothing in the shop now."))]))
  }).catch((error) => box.replaceChildren(make("p", t(error.message))))
  return box
}
const change = () => { say(""); save(); return show().catch((error) => say(error.message)) }
$("share").onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $("share").textContent = t("Link copied") } catch { prompt(t("Copy this link"), location.href) }
  setTimeout(() => { $("share").textContent = t("Copy the link of this PC") }, 3000)
}
$("error").onclick = () => say("")
addEventListener("hashchange", () => restore().then(show).catch((error) => say(error.message)))
restore().then(show).catch((error) => say(error.message)).finally(() => { document.querySelector("main").hidden = false })
