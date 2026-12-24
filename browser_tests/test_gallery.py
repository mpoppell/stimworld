"""The React building blocks must look exactly like the old ones they replace."""
from pathlib import Path

import pytest

COVERS = {"app/atoms/", "app/molecules/"}  # what this file checks, for affected.py

# how everything looked in 0.31, before any of it moved to React
STYLES = (Path(__file__).parent / "before/app-0.31.css").read_text()

# examples in the gallery, and the old markup each stands in for. compare.py checks the rest, as whole screens
OLD = {
    "Button": {
        "Filled": '<button type="button" class="btn filled state">Save</button>',
        "Tonal": '<button type="button" class="btn tonal state">Save</button>',
        "Outlined": '<button type="button" class="btn outlined state">Save</button>',
        "Text": '<button type="button" class="btn text state">Save</button>',
        "Danger": '<button type="button" class="btn text state danger">Delete</button>',
        "With an icon": '<button type="button" class="btn filled state">{edit}Edit</button>',
        "Disabled": '<button type="button" class="btn filled state" disabled>Save</button>',
        "Disabled text": '<button type="button" class="btn text state" disabled>Save</button>',
    },
    "IconButton": {
        "Plain": '<button type="button" class="icon-btn state" title="Edit" aria-label="Edit">{edit}</button>',
        "Tonal": '<button type="button" class="icon-btn state tonal" title="Edit" aria-label="Edit">{edit}</button>',
        "Disabled": '<button type="button" class="icon-btn state" title="Edit" aria-label="Edit" disabled>{edit}</button>',
    },
    "Toast": {
        "Message": '<div class="stand"><div class="snackbar show" role="status"><span>Added to Home tasks</span></div></div>',
        "With Undo": '<div class="stand"><div class="snackbar show" role="status"><span>Completed</span><button type="button" class="btn text state">Undo</button></div></div>',
        "Error": '<div class="stand"><div class="snackbar show error" role="status"><span>That stream is archived</span><button type="button" class="btn text state">Try again</button></div></div>',
        "Hidden": '<div class="stand"><div class="snackbar" role="status"><span>Completed</span></div></div>',
    },
    "Icon": {"Normal": "{edit}", "Small": '<svg viewBox="0 -960 960 960" aria-hidden="true" class="ic" style="width: 18px; height: 18px"><path d="{edit-shape}"></path></svg>'},
}

# everything the browser worked out about an element, its state layer and its icon
LOOK = """(root) => {
  const all = (el, pseudo) => Object.fromEntries([...getComputedStyle(el, pseudo)]
    .filter((n) => !n.startsWith("--")).map((n) => [n, getComputedStyle(el, pseudo).getPropertyValue(n)
      .replace(/^0px 0px$/, "0% 0%")]));  // the build shortens "transparent" to "0 0": no picture, so no difference
  return [root, ...root.querySelectorAll("*")].map((el) => {
    const { width, height } = el.getBoundingClientRect();
    return { tag: el.tagName, width, height, self: all(el), layer: all(el, "::before") };
  });
}"""


def unlike(new, old) -> list:
    """Each thing that isn't the same, as (which element, what, new, old)."""
    if [n["tag"] for n in new] != [o["tag"] for o in old]:
        return [("elements", [n["tag"] for n in new], [o["tag"] for o in old])]
    found = []
    for n, o in zip(new, old):
        found += [(n["tag"], size, n[size], o[size]) for size in ("width", "height")
                  if abs(n[size] - o[size]) > 0.05]  # where it sits on the page moves the last decimals
        for part in ("self", "layer"):
            found += [(n["tag"], part, k, n[part].get(k), o[part].get(k))
                      for k in n[part].keys() | o[part].keys() if n[part].get(k) != o[part].get(k)]
    return found


@pytest.fixture
def gallery(server, page_at):
    page = page_at("desktop")
    page.goto(server["base"] + "gallery")
    page.wait_for_selector("[data-example]")
    return page


@pytest.mark.parametrize("theme", ["light", "dark"])
def test_react_blocks_match_the_old_ones(gallery, theme):
    page = gallery
    old = page.context.new_page()
    old.goto(page.url)
    old.wait_for_selector("[data-example]")
    old.evaluate("document.querySelectorAll('link[rel=stylesheet], #root').forEach(e => e.remove())")
    static = page.url.replace("/gallery", "/static/")
    old.add_style_tag(url=static + "theme.css")
    old.add_style_tag(content=STYLES.replace('url("fonts/', f'url("{static}fonts/'))
    old.evaluate("Promise.all([...document.fonts].map(f => f.load())).then(() => {})")  # they load only once used
    for each in (page, old):
        each.evaluate("t => { document.documentElement.dataset.theme = t; document.documentElement.dataset.context = 'home'; }", theme)
        each.add_style_tag(content="*, *::before { transition: none !important; }"
                                   ".stand { transform: scale(1); width: 420px; height: 90px; }")  # holds things that float
    for name, examples in OLD.items():
        for example, markup in examples.items():
            new_look = page.locator(f'[data-component="{name}"] [data-example="{example}"] > *').evaluate(LOOK)
            old_look = old.evaluate_handle("""(markup) => {
              document.querySelector("#old-box")?.remove();
              const box = Object.assign(document.createElement("div"), { id: "old-box" });
              box.style.cssText = "position: fixed; inset: 0 auto auto 0; display: flex; background: var(--md-sys-color-surface); z-index: 999";
              box.innerHTML = markup.replace("{edit-shape}", SW_ICONS.edit).replace("{edit}", `<svg viewBox="0 -960 960 960" aria-hidden="true" class="ic"><path d="${SW_ICONS.edit}"></path></svg>`);
              document.body.append(box);
              return box.firstElementChild;
            }""", markup).evaluate(LOOK)
            assert unlike(new_look, old_look) == [], f"{name}: {example}"


def test_gallery_can_switch_between_light_and_dark(gallery):
    page, switches = gallery, gallery.locator("h1 + div")  # the examples have buttons with the same names
    switches.get_by_role("button", name="Dark", exact=True).click()
    assert page.evaluate("document.documentElement.dataset.theme") == "dark"
    switches.get_by_role("button", name="Work", exact=True).click()
    assert page.evaluate("document.documentElement.dataset.context") == "work"
