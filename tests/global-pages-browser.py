"""Synthetic GitHub Pages preview: real Chromium navigation and mobile rendering."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

import os
ROOT = os.environ.get("PULSO_TEST_ROOT", "http://127.0.0.1:3434/web-pulso-ve/")
ORIGIN = ROOT.split("/web-pulso-ve/", 1)[0] + "/"
with sync_playwright() as playwright:
    chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium")
    assert chrome, "Chromium executable unavailable"
    browser = playwright.chromium.launch(executable_path=chrome, headless=True, args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    remote = []
    page.on("request", lambda request: remote.append(request.url) if not request.url.startswith(ORIGIN) else None)
    response = page.goto(ROOT, wait_until="networkidle")
    assert response and response.status == 200
    # Compact header stays one row, with the theme icon accessible above cards.
    topbar = page.locator("header.top")
    nav = topbar.locator(".wrap.nav")
    assert topbar.count() == 1
    assert nav.evaluate("(el) => Math.round(el.getBoundingClientRect().height)") == 54
    assert topbar.get_by_role("navigation").count() == 1
    assert topbar.locator(".theme-toggle svg").count() == 1

    assert page.get_by_text("VISTA PREVIA PÚBLICA").count() == 0
    assert page.locator(".banner").count() == 0

    # Clear first screen: search first, guidance and credits only in footer.
    hero_intro = page.locator(".wrap.hero")
    assert hero_intro.get_by_role("heading", name="¿Tu internet, banco o aplicación está fallando?").count() == 1
    assert hero_intro.get_by_text("Busca tu servicio y consulta su información en PulsoVE.").count() == 1
    assert hero_intro.locator(".stats").count() == 0
    assert hero_intro.locator(".intro-guide").count() == 0
    assert hero_intro.get_by_role("link", name="Ver plataformas").get_attribute("href") == "/web-pulso-ve/servicios/"
    assert hero_intro.locator("#quicksearch").count() == 1
    assert hero_intro.locator("#home-search-count").inner_text().strip() == "Destacados"
    assert page.locator("header.top .navlinks a").all_inner_texts() == ["Inicio", "Servicios"]
    assert page.get_by_text("Gráficos ilustrativos, no indicadores de disponibilidad actual", exact=False).count() == 1
    help_section = page.locator("footer #ayuda")
    assert help_section.get_by_role("heading", name="¿Cómo usar PulsoVE?").count() == 1
    steps = help_section.locator("ol.footer-steps > li")
    assert steps.count() == 3
    for heading in ("Busca", "Revisa", "Reporta"):
        assert steps.get_by_text(heading, exact=True).count() == 1
    assert page.locator("footer").get_by_role("link", name="Logos y créditos").get_attribute("href") == "/web-pulso-ve/creditos-marcas/"
    assert page.locator("header").get_by_text("Logos y créditos").count() == 0

    for name in ("Cloudflare", "Gmail", "Outlook", "Fortnite"):
        assert page.get_by_role("link", name="Ver ficha de " + name).count() == 1, name

    # Editorial category identity belongs inside the cards, never as an
    # artificial top border or a status warning.
    sky_wash = page.locator("#nube .card .logo-area").first.evaluate(
        "(el) => getComputedStyle(el).backgroundColor")
    rose_wash = page.locator("#juegos .card .logo-area").first.evaluate(
        "(el) => getComputedStyle(el).backgroundColor")
    assert sky_wash != rose_wash, ("Distinct category washes", sky_wash, rose_wash)

    assert page.locator("#nube .card").count() == 6
    assert page.locator("#correo .card").count() == 6
    assert page.locator("#juegos .card").count() == 6
    assert page.locator("#ia-comunidad .card").count() == 6
    assert page.locator("#comercio .card").count() == 6
    for section in ("redes-globales", "entretenimiento", "juegos-nuevos"):
        assert page.locator("#" + section + " .card").count() == 6
    charts = page.locator("main .card .demo-chart")
    assert charts.count() == 60, "All 60 visible cards need illustrative charts"
    assert page.locator("main .card .demo-label").count() == 0, "No redundant demo label in cards"
    assert page.locator("main .card .notice").count() == 0, "No repeated disclaimer beneath each chart"
    assert page.locator(".banner").count() == 0, "No loud preview banner"
    assert page.locator("#nube .card .name").first.is_visible()
    assert page.locator("main .card .card-cta").count() == 0, "No redundant Ver detalles CTA"
    assert page.locator("#nube .card .card-actions").first.is_visible()
    # The removed decoration is the colored line, not radius or shadow.
    borderless = page.locator("#nube .card").first
    assert borderless.evaluate("(el) => getComputedStyle(el).borderTopWidth") == "0px"
    assert borderless.evaluate("(el) => getComputedStyle(el).borderTopLeftRadius") == "13px"
    assert borderless.evaluate("(el) => getComputedStyle(el).boxShadow") != "none"
    colors = page.locator("#nube .card").first.evaluate("(el) => getComputedStyle(el).getPropertyValue('--plot').trim()")
    games_color = page.locator("#juegos .card").first.evaluate("(el) => getComputedStyle(el).getPropertyValue('--plot').trim()")
    assert colors != games_color, "Chart traces identify categories without decorative borders"
    assert page.locator("main .section-index").count() == 9, "Every homepage group needs its editorial number"
    for card in page.locator("#nube .card").all():
        appearance = card.evaluate("""(el) => {
          const s = getComputedStyle(el);
          return { border: s.borderTopWidth, radius: s.borderTopLeftRadius, shadow: s.boxShadow }
        }""")
        assert appearance["border"] == "0px", ("No colored top border", appearance)
        assert appearance["radius"] == "13px", ("Restore softly rounded cards", appearance)
        assert appearance["shadow"] != "none", ("Restore restrained depth", appearance)
        link = card.locator(":scope > a.card-link")
        assert link.count() == 1
        assert link.evaluate("(el) => getComputedStyle(el, '::after').position") == "absolute"
        assert link.evaluate("(el) => getComputedStyle(el, '::after').cursor") == "pointer"
        assert card.locator(":scope > .card-actions").evaluate("(el) => getComputedStyle(el).pointerEvents") == "none"
        for button in card.locator(":scope > .card-actions button").all():
            assert button.evaluate("(el) => getComputedStyle(el).pointerEvents") == "auto"
    hero = page.locator(".wrap.hero").first
    assert hero.evaluate("(el) => getComputedStyle(el).borderTopWidth") == "0px"
    assert hero.evaluate("(el) => getComputedStyle(el).borderTopLeftRadius") == "16px"
    assert hero.evaluate("(el) => getComputedStyle(el).boxShadow") != "none"

    # Quick filters, search reset, keyboard search and display mode are real controls.
    page.get_by_role("button", name="Nube", exact=True).click()
    assert page.get_by_role("button", name="Nube", exact=True).get_attribute("aria-pressed") == "true"
    assert page.locator("main .card:visible").count() >= 6
    assert page.locator("#home-search-count").inner_text().endswith("resultados")
    page.get_by_role("button", name="Todos", exact=True).click()
    assert page.locator("main .card:visible").count() == 60
    page.locator("#quicksearch").fill("zzzzsinresultados")
    assert page.locator("main .card:visible").count() == 0
    assert page.locator("#home-empty").is_visible()
    page.get_by_role("button", name="Limpiar").click()
    assert page.locator("main .card:visible").count() == 60
    page.locator("#quicksearch").blur()
    page.keyboard.press("/")
    assert page.locator("#quicksearch").evaluate("(el) => document.activeElement === el")
    page.locator("#quicksearch").fill("FórTniTE")
    assert page.locator("main .card:visible").count() >= 1
    page.keyboard.press("Escape")
    assert page.locator("main .card:visible").count() == 60
    assert page.locator("#quicksearch").evaluate("(el) => document.activeElement === el")
    theme = page.locator("#theme-toggle")
    assert theme.get_attribute("aria-label") == "Cambiar a modo oscuro"
    assert theme.locator("svg[aria-hidden=true]").count() == 1
    assert theme.inner_text().strip() == "", "Theme button should contain only an icon"
    assert theme.evaluate("(el) => el.getBoundingClientRect().width") >= 44
    assert page.locator("body").get_attribute("data-theme") == "light", "Light is the initial high-contrast presentation"
    theme.click()
    assert page.locator("body").get_attribute("data-theme") == "dark"
    assert theme.get_attribute("aria-pressed") == "true"
    assert theme.get_attribute("aria-label") == "Cambiar a modo claro"
    assert theme.locator("svg[aria-hidden=true]").count() == 1
    assert theme.inner_text().strip() == ""
    page.reload(wait_until="networkidle")
    assert page.locator("body").get_attribute("data-theme") == "dark"
    page.locator("#theme-toggle").click()
    assert page.locator("body").get_attribute("data-theme") == "light"
    assert "ilustrativo" in charts.first.get_attribute("aria-label")
    assert charts.nth(0).locator("polyline").get_attribute("points") != charts.nth(1).locator("polyline").get_attribute("points")
    assert page.get_by_text("Gráficos ficticios de ejemplo").count() == 0


    # Inspect real rendered geometry: actions may not occupy the chart column,
    # and the brand/chart bands must align across an entire grid row.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        top_height = topbar.evaluate("(el) => Math.round(el.getBoundingClientRect().height)")
        assert top_height <= 56, ("Header must not wrap into a second row", width, top_height)
        controls = topbar.locator(".navlinks a")
        assert controls.count() == 2
        theme_box = topbar.locator("#theme-toggle").bounding_box()
        assert theme_box is not None
        assert theme_box["x"] + theme_box["width"] <= width + 1, ("Theme icon off screen", width)
        assert topbar.locator(".navlinks").evaluate(
            "(el) => getComputedStyle(el).overflowX") == "auto"
        count = page.locator("#juegos .cards").evaluate(
            "(el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length"
        )
        assert count == (2 if width < 760 else (3 if width < 1060 else 6)), (width, count)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), f"Horizontal overflow: {width}"
        for step in steps.all():
            left = step.bounding_box()
            assert left is not None
            assert left["x"] >= -2 and left["x"] + left["width"] <= width + 2, ("Footer help step out of view", width, left)
        measurements = page.locator("#nube .card").evaluate_all("""(cards) => cards.map(card => {
          const rect = (selector) => {
            const el = selector === '.card' ? card : card.querySelector(selector);
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
          };
          return {
            card: rect('.card'), toolbar: rect('.card-actions'),
            header: rect('.card-header'), logo: rect('.logo-area'),
            graph: rect('.demo-chart'), signal: rect('.signal'),
            link: rect('.card-link'), alert: rect('.report-quick'), star: rect('.star')
          };
        })""")
        for box in measurements:
            assert box["header"]["top"] >= box["link"]["top"] - 1, (width, "header should start in full-width link", box)
            assert box["header"]["bottom"] <= box["logo"]["top"] + 1, (width, "header/logo overlap", box)
            assert box["logo"]["bottom"] <= box["signal"]["top"] + 2, (width, "logo/chart overlap", box)
            assert box["link"]["bottom"] <= box["toolbar"]["top"] + 1, (width, "actions must be below card content", box)
            assert box["signal"]["bottom"] <= box["toolbar"]["top"] + 1, (width, "footer overlaps trend", box)
            assert box["graph"]["width"] >= box["link"]["width"] - 32, (width, "graph too narrow", box)
            assert box["alert"]["right"] + 2 <= box["star"]["left"], (width, "actions overlap", box)
            assert box["alert"]["top"] >= box["card"]["top"] - 1
            assert box["star"]["right"] <= box["card"]["right"] + 1
        assert max(b["graph"]["height"] for b in measurements) - min(b["graph"]["height"] for b in measurements) < 1
        assert max(b["graph"]["width"] for b in measurements) - min(b["graph"]["width"] for b in measurements) < 1
        assert max(b["card"]["height"] for b in measurements) - min(b["card"]["height"] for b in measurements) < 2

    page.set_viewport_size({"width": 390, "height": 844})
    logo = page.locator("#nube img[src$='/brands/cloudflare.svg']").first
    logo.scroll_into_view_if_needed()
    logo.evaluate("(el) => el.decode()")
    assert logo.evaluate("(el) => el.naturalWidth > 0")
    cloudflare_card = page.locator("#nube .card[data-slug='cloudflare']")
    example_line = cloudflare_card.locator("svg.demo-chart polyline").get_attribute("points")
    fallback = cloudflare_card.locator(".monogram")
    assert fallback.count() == 1
    assert fallback.get_attribute("hidden") is not None
    assert fallback.evaluate("(el) => getComputedStyle(el).display") == "none", "Logo must not show alongside monogram"
    logo.evaluate("(el) => el.dispatchEvent(new Event('error'))")
    assert fallback.is_visible(), "Monogram must appear when a logo fails"
    assert not logo.is_visible(), "Broken logo should be hidden"
    page.reload(wait_until="networkidle")
    cloudflare_card = page.locator("#nube .card[data-slug='cloudflare']")
    assert cloudflare_card.locator("svg.demo-chart polyline").get_attribute("points") == example_line, "Demo must be deterministic across reloads"
    assert cloudflare_card.locator(".logo").is_visible()
    assert not cloudflare_card.locator(".monogram").is_visible()
    report = cloudflare_card.locator("button[data-report='cloudflare']")
    assert report.count() == 1, "Every card needs a quick report action"
    assert report.inner_text() == "!", "Report must be a compact icon, not a large text button"
    assert report.evaluate("(el) => Math.round(el.getBoundingClientRect().width)") <= 40
    assert report.evaluate("(el) => getComputedStyle(el).backgroundColor") == "rgb(198, 41, 52)"
    star = cloudflare_card.locator("button[data-fav='cloudflare']")
    assert report.evaluate("(el) => el.getBoundingClientRect().right") < star.evaluate("(el) => el.getBoundingClientRect().left")

    report.click()
    dialog = page.locator("#demo-report-dialog")
    assert dialog.is_visible(), "Quick report preview should open as a modal"
    assert page.locator("#demo-report-service").inner_text() == "Cloudflare"
    assert page.locator("#demo-issue option").count() >= 2
    assert page.locator("#demo-state option").count() == 25
    assert page.get_by_text("Este formulario no envía ni almacena reportes.").count() == 1
    page.locator("#demo-state").select_option("VE-A")
    page.locator("#demo-consent").check()
    page.get_by_role("button", name="Probar formulario").click()
    assert "No se envió ni guardó" in page.locator("#demo-report-feedback").inner_text()
    page.get_by_role("button", name="Cancelar").click()
    assert not dialog.is_visible()
    page.locator("button[data-fav='cloudflare']").first.click()
    assert page.locator("button[data-fav='cloudflare']").first.get_attribute("aria-pressed") == "true"
    page.reload(wait_until="networkidle")
    assert page.locator("button[data-fav='cloudflare']").first.get_attribute("aria-pressed") == "true"

    Path("artifacts").mkdir(exist_ok=True)
    page.screenshot(path="artifacts/global-pages-390.png", full_page=True, animations="disabled")
    page.set_viewport_size({"width": 320, "height": 844})
    page.screenshot(path="artifacts/global-pages-320.png", full_page=True, animations="disabled")

    response = page.goto(ROOT + "servicios/", wait_until="networkidle")
    assert response and response.status == 200
    assert page.locator("#directory-cards .card").count() == 579
    # Every specifically reported missing brand must render a real local icon.
    priority_logos = ["aliexpress", "ebay", "minecraft", "amazon", "tumblr",
                      "youtube-music", "overwatch-2", "pokemon-go", "gta-online",
                      "brawl-stars", "among-us"]
    for slug in priority_logos:
        tile = page.locator("#directory-cards .card[data-slug='" + slug + "']")
        assert tile.count() == 1, slug
        img = tile.locator("img.logo")
        assert img.count() == 1, "No image mapped: " + slug
        assert img.get_attribute("src").endswith("/brands/" + slug + ".svg"), slug
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => { el.loading = 'eager'; }")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), "Broken asset: " + slug
        assert tile.locator(".monogram").get_attribute("hidden") is not None
    # Newly sourced Venezuelan identifiers must load from local files, not
    # third-party URLs or default monograms.
    for slug in ("seniat", "mercantil", "sistema-patria"):
        tile = page.locator("#directory-cards .card[data-slug='" + slug + "']")
        assert tile.count() == 1, slug
        img = tile.locator("img.logo")
        assert img.count() == 1, "Missing reviewed asset: " + slug
        assert img.get_attribute("src").endswith("/brands/" + slug + ".svg")
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => { el.loading = 'eager'; }")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), slug
        assert tile.locator(".monogram").get_attribute("hidden") is not None

    # Community-sourced iconography must load locally and hide the fallback.
    for slug in ("pedidosya", "yango"):
        tile = page.locator("#directory-cards .card[data-slug='" + slug + "']")
        img = tile.locator("img.logo")
        assert img.count() == 1, "Reviewed community illustration missing: " + slug
        assert img.get_attribute("src").endswith("/brands/" + slug + ".svg")
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => { el.loading = 'eager'; }")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), slug
        assert tile.locator(".monogram").get_attribute("hidden") is not None

    # Source-backed community representations must load without network hotlinks.
    for slug in ("bbva-provincial", "aol-mail", "mobile-legends"):
        tile = page.locator("#directory-cards .card[data-slug='" + slug + "']")
        img = tile.locator("img.logo")
        assert img.count() == 1, "Missing logo source for " + slug
        assert img.get_attribute("src").endswith("/brands/" + slug + ".svg")
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => { el.loading = 'eager'; }")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), "Broken SVG for " + slug
        assert tile.locator(".monogram").get_attribute("hidden") is not None

    # Five locally relevant services must have decoded SVGs with monogram hidden.
    for slug in ("cashea", "bnc", "ridery", "zinli", "zupper"):
        tile = page.locator("#directory-cards .card[data-slug='" + slug + "']")
        img = tile.locator("img.logo")
        assert img.count() == 1, "Missing approved community icon: " + slug
        assert img.get_attribute("src").endswith("/brands/" + slug + ".svg")
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => { el.loading = 'eager'; }")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), slug
        assert tile.locator(".monogram").get_attribute("hidden") is not None

    # The additional Warzone illustration must decode in the static preview.
    warzone = page.locator("#directory-cards .card[data-slug='call-of-duty-warzone']")
    warzone_logo = warzone.locator("img.logo")
    assert warzone_logo.count() == 1
    assert warzone_logo.get_attribute("src").endswith("/brands/call-of-duty-warzone.svg")
    warzone_logo.scroll_into_view_if_needed()
    warzone_logo.evaluate("(el) => { el.loading = 'eager'; }")
    warzone_logo.evaluate("(el) => el.decode()")
    assert warzone_logo.evaluate("(el) => el.complete && el.naturalWidth > 0")
    assert warzone.locator(".monogram").get_attribute("hidden") is not None

    assert page.locator("#directory-cards button[data-report]").count() == 579
    assert page.locator("#directory-cards .demo-label").count() == 0
    assert page.locator("#directory-cards .notice").count() == 0
    page.locator("#directory-sort").select_option("category")
    cats = page.locator("#directory-cards .card").evaluate_all("(items) => items.map(item => item.dataset.category)")
    assert cats == sorted(cats), "Directory groups by category when selected"
    page.locator("#directory-sort").select_option("favorites")
    assert page.locator("#directory-cards .card").first.get_attribute("data-slug") == "cloudflare", "Favorited platform should be first"
    page.locator("#directory-sort").select_option("name")
    page.locator("#directory-search").fill("OútLoOk")
    assert page.locator("#directory-cards .card:visible").count() == 1
    assert page.locator("#directory-cards .card:visible .name").inner_text() == "Outlook"
    page.locator("#directory-search").fill("")
    page.locator("#category-filter").select_option("videojuegos")
    assert page.locator("#directory-cards .card:visible").count() >= 20
    # Recover from an empty intersection with one keyboard action, without
    # losing the sort preference or moving beyond the mobile viewport.
    page.locator("#directory-sort").select_option("category")
    for width in (320, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        search = page.locator("#directory-search")
        category = page.locator("#category-filter")
        favorites_only = page.locator("#favorites-only")
        search.fill("zzzz-no-coincide")
        category.select_option("videojuegos")
        favorites_only.check()
        empty = page.locator("#empty-result")
        assert empty.is_visible()
        assert page.get_by_role("status").filter(has_text="0 servicios").count() == 1
        reset = empty.get_by_role("button", name="Quitar filtros")
        assert reset.is_visible()
        assert reset.evaluate("(el) => el.getBoundingClientRect().right <= innerWidth")
        reset.press("Enter")
        assert empty.is_hidden()
        assert search.evaluate("(el) => document.activeElement === el")
        assert search.input_value() == "" and category.input_value() == ""
        assert not favorites_only.is_checked()
        assert page.locator("#directory-sort").input_value() == "category"
        assert page.locator("#directory-cards .card:visible").count() == 579
    page.set_viewport_size({"width": 390, "height": 844})
    page.locator("#directory-sort").select_option("name")
    # Every service card should open a full independent profile, not filter the directory.
    page.locator("#directory-search").fill("")
    page.locator("#category-filter").select_option("")
    outlook = page.locator("#directory-cards .card[data-slug='outlook']")
    outlook.scroll_into_view_if_needed()
    # Footer's empty left side must be an active detail link, not dead space.
    # Its dedicated report/favorite buttons must remain independent.
    footer_box = outlook.locator(":scope > .card-actions").bounding_box()
    assert footer_box is not None
    page.mouse.click(footer_box["x"] + 8, footer_box["y"] + footer_box["height"] / 2)
    page.wait_for_url("**/web-pulso-ve/servicios/outlook/", timeout=30000)
    assert page.url.endswith("/web-pulso-ve/servicios/outlook/")
    assert page.get_by_role("heading", name="Outlook", exact=True).count() == 1
    assert "Microsoft" in page.locator(".profile-panel").first.inner_text()
    assert page.get_by_role("heading", name="Historial de incidentes", exact=True).count() == 1
    assert page.locator(".profile-chart svg").count() == 1
    assert page.get_by_role("heading", name="Acerca de la empresa y el servicio").count() == 1
    assert "correo" in page.locator(".profile-panel.profile-wide").first.inner_text().lower()
    assert page.locator("#demo-point option").count() == 24
    assert "puntos ilustrativos" in page.locator("#demo-chart-readout").inner_text()
    old_plot = page.locator("#detail-chart").inner_html()
    page.locator("#demo-range").select_option("7d")
    assert page.locator("#demo-point option").count() == 7
    assert page.locator("#detail-chart").inner_html() != old_plot
    page.locator("#demo-mode").select_option("barras")
    assert page.locator("#detail-chart rect[fill='#50cbb9']").count() == 7
    page.locator("#demo-point").select_option("1")
    assert "ilustrativo" in page.locator("#demo-observation-text").inner_text()
    page.locator("#demo-range").select_option("90d")
    assert page.locator("#demo-point option").count() == 90
    before_hover = page.locator("#demo-chart-readout").inner_text()
    page.locator("#detail-chart").hover(position={"x": 20, "y": 70})
    assert page.locator("#demo-chart-readout").inner_text() != before_hover
    page.locator("#detail-chart").click(position={"x": 20, "y": 70})
    assert int(page.locator("#demo-point").input_value()) < 10, "Click near the chart start must select an early point"
    page.locator("#demo-mode").select_option("area")
    assert page.locator("#detail-chart path[fill='#2ab8a3']").count() == 1
    page.locator("#detail-chart").focus()
    page.keyboard.press("ArrowLeft")
    assert "puntos ilustrativos" in page.locator("#demo-chart-readout").inner_text()
    page.locator("#demo-range").select_option("30d")
    assert page.locator("#demo-point option").count() == 30
    assert page.get_by_role("link", name="Consultar la fuente").count() == 1
    assert "Gráfico ilustrativo" in page.locator(".profile-panel.profile-wide").nth(1).inner_text()
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), ("detail overflow", width)
    page.get_by_role("link", name="Volver a servicios").click()
    page.wait_for_url("**/web-pulso-ve/servicios/", timeout=30000)
    # The directory is populated client-side: navigation can finish before
    # all 579 cards appear. Wait for real rendering, never weaken the count.
    page.wait_for_function(
        "() => document.querySelectorAll('#directory-cards .card').length === 579",
        timeout=30000,
    )
    assert page.url.endswith("/web-pulso-ve/servicios/")
    assert page.locator("#directory-cards .card").count() == 579
    # Sort moves a favorited card: the same star must retain focus. In a
    # favorites-only view, a removed star instead focuses the next surviving
    # star or, after the last removal, the filter that controls the empty view.
    for width in (320, 390, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        page.evaluate("localStorage.removeItem('pulsove:favorites:v1')")
        page.reload(wait_until="domcontentloaded")
        page.locator("#directory-sort").select_option("favorites")
        for slug in ("gmail", "cloudflare"):
            star = page.locator(f'#directory-cards [data-fav="{slug}"]')
            star.press("Enter")
            assert star.evaluate("(el) => document.activeElement === el"), (slug, width)
        page.locator("#favorites-only").check()
        stars = page.locator("#directory-cards .card:visible [data-fav]")
        stars.first.press("Space")
        assert stars.count() == 1 and stars.first.evaluate("(el) => document.activeElement === el"), width
        stars.first.press("Space")
        assert page.locator("#empty-result").is_visible(), width
        assert page.locator("#favorites-only").evaluate("(el) => document.activeElement === el"), width
    page.goto(ROOT + "servicios/cloudflare/", wait_until="networkidle")
    assert page.get_by_role("heading", name="Cloudflare", exact=True).count() == 1
    assert "Cloudflare, Inc." in page.locator(".profile-panel").first.inner_text()
    assert "Estado actual no consultado" in page.locator(".profile-panel").nth(1).inner_text()
    assert page.locator(".profile-tags span").count() >= 3
    assert remote == [], "Demo must not request third-party hosts"
    # Newly requested Chile and Venezuela names must resolve to individual
    # static profiles, with local monogram fallback for missing approved logos.
    for slug, title in [
        ("bancoestado", "BancoEstado"),
        ("movistar-chile", "Movistar Chile"),
        ("aba-cantv", "ABA CANTV"),
        ("claveunica", "ClaveÚnica"),
        ("starlink", "Starlink"),
    ]:
        page.goto(ROOT + "servicios/" + slug + "/", wait_until="networkidle")
        assert page.get_by_role("heading", name=title, exact=True).count() == 1, slug
        assert page.get_by_text("Estado actual no consultado").count() == 1, slug
        assert "Referencia solicitada:" in page.locator(".profile-hero").inner_text(), slug
    assert remote == [], "Newly added services must never load unverified external logos"

    # The documentation lives in Pages too, without claiming that this
    # static preview collects reports or monitors providers in real time.
    page.goto(ROOT + "metodologia/", wait_until="networkidle")
    assert page.get_by_role("heading", name="Examinamos reportes ciudadanos para identificar posibles problemas de servicio.").count() == 1
    assert page.locator(".method-page .guide-item").count() == 7
    assert page.get_by_role("heading", name="Cómo identificamos un posible incidente").count() == 1
    assert "90 días" in page.locator(".method-page .figures").inner_text()
    assert "15 min" in page.locator(".method-page .figures").inner_text()
    assert "no envía ni almacena reportes" in page.locator(".method-page").inner_text()
    assert page.locator("footer a[href$='/metodologia/']").count() == 1
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), ("methodology overflow", width)
    page.set_viewport_size({"width": 390, "height": 844})
    page.screenshot(path="artifacts/global-pages-methodology-390.png", full_page=False, animations="disabled")

    # Changes to demo favorites must update the other open directory without a reload.
    other = context.new_page()
    mirror = context.new_page()
    other.goto(ROOT + "servicios/")
    mirror.goto(ROOT + "servicios/")
    other.evaluate("localStorage.removeItem('pulsove:favorites:v1')")
    mirror.locator("#favorites-only").check()
    mirror.locator("#empty-result").wait_for()
    other.locator("#directory-search").fill("Cloudflare")
    other.locator("[data-fav=cloudflare]").click()
    mirrored_favorite = mirror.locator("[data-fav=cloudflare]")
    mirrored_favorite.wait_for()
    assert mirrored_favorite.get_attribute("aria-pressed") == "true"
    mirrored_favorite.focus()
    other.evaluate("localStorage.clear()")
    mirror.locator("#empty-result").wait_for()
    assert mirror.locator("#favorites-only").evaluate("(el) => el === document.activeElement")
    assert mirrored_favorite.get_attribute("aria-pressed") == "false"
    assert mirror.locator("#result-count").inner_text() == "0 servicios"
    other.close()
    mirror.close()

    print("PASS: 579 services; logos exclusive with fallback, 579 quick-report modal actions, simulated form without backend, responsive cards and no external requests")
    browser.close()
