#!/usr/bin/env python3
"""Real Chromium smoke test for PulsoVE service tiles on mobile."""
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium")
if not chrome:
    raise SystemExit("Chrome is required for the responsive smoke test")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=chrome, headless=True, args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    response = page.goto("http://127.0.0.1:3000/", wait_until="networkidle", timeout=45000)
    assert response and response.status == 200, "Home must serve HTTP 200"
    assert page.locator("html").get_attribute("data-scroll-behavior") == "smooth"
    # Next.js should serve the branded tab icon, not merely link a filename.
    icon = page.locator("link[rel~='icon'][type='image/svg+xml']").first
    assert icon.count() == 1, "Home must advertise the PulsoVE SVG icon"
    icon_url = icon.evaluate("(el) => el.href")
    assert icon_url.startswith("http://127.0.0.1:3000/"), icon_url
    icon_response = page.request.get(icon_url)
    assert icon_response.status == 200, "The PulsoVE icon must be served"
    assert icon_response.headers.get("content-type", "").startswith("image/svg+xml")
    assert 'stroke="#00c2a8"' in icon_response.text(), "The SVG must contain the PulsoVE pulse"

    header = page.locator("header.pulsove-header")
    assert header.count() == 1
    assert header.evaluate("(el) => Math.round(el.getBoundingClientRect().height)") <= 56
    assert header.get_by_role("navigation", name="Principal").count() == 1
    assert header.get_by_role("button", name="Cambiar a modo oscuro").count() == 1

    # Both versions of PulsoVE use a top-right icon-only theme toggle.
    theme_toggle = page.get_by_role("button", name="Cambiar a modo oscuro")
    assert theme_toggle.count() == 1
    assert theme_toggle.locator("svg[aria-hidden=true]").count() == 1
    assert theme_toggle.inner_text().strip() == ""
    assert theme_toggle.evaluate("(el) => el.getBoundingClientRect().width") >= 44
    theme_toggle.click()
    assert page.locator("html").evaluate("(el) => el.classList.contains('dark')")
    assert page.get_by_role("button", name="Cambiar a modo claro").get_attribute("aria-pressed") == "true"
    page.reload(wait_until="networkidle")
    assert page.locator("html").evaluate("(el) => el.classList.contains('dark')")
    page.get_by_role("button", name="Cambiar a modo claro").click()
    assert not page.locator("html").evaluate("(el) => el.classList.contains('dark')")

    # The switch must also work when the browser denies localStorage.
    blocked_context = browser.new_context(
        viewport={"width": 390, "height": 844},
        color_scheme="dark",
    )
    blocked_context.add_init_script(
        "Object.defineProperty(window, 'localStorage', { get() { "
        "throw new DOMException('Storage blocked', 'SecurityError'); } });"
    )
    blocked = blocked_context.new_page()
    blocked_response = blocked.goto("http://127.0.0.1:3000/metodologia", wait_until="domcontentloaded", timeout=45000)
    assert blocked_response and blocked_response.status == 200
    blocked.locator("html.dark").wait_for(state="attached")
    light = blocked.get_by_role("button", name="Cambiar a modo claro")
    light.wait_for()
    assert light.get_attribute("aria-pressed") == "true"
    light.press("Space")
    dark = blocked.get_by_role("button", name="Cambiar a modo oscuro")
    dark.wait_for()
    assert dark.get_attribute("aria-pressed") == "false"
    assert not blocked.locator("html").evaluate("(el) => el.classList.contains('dark')")
    dark.press("Enter")
    light.wait_for()
    assert light.get_attribute("aria-pressed") == "true"
    assert blocked.locator("html").evaluate("(el) => el.classList.contains('dark')")
    blocked_context.close()

    # The first Tab can bypass repeated navigation, even without JavaScript.
    for width, scheme in ((390, "dark"), (1280, "light")):
        skip_context = browser.new_context(
            viewport={"width": width, "height": 844},
            color_scheme=scheme,
            java_script_enabled=False,
        )
        keyboard_page = skip_context.new_page()
        keyboard_response = keyboard_page.goto(
            "http://127.0.0.1:3000/metodologia", wait_until="domcontentloaded", timeout=45000
        )
        assert keyboard_response and keyboard_response.status == 200
        keyboard_page.keyboard.press("Tab")
        assert keyboard_page.locator(":focus").inner_text() == "Saltar al contenido principal"
        skip = keyboard_page.get_by_role("link", name="Saltar al contenido principal")
        box = skip.bounding_box()
        assert box and box["y"] >= 0 and box["y"] + box["height"] <= 844
        keyboard_page.keyboard.press("Enter")
        assert keyboard_page.locator("main#contenido-principal:focus").count() == 1
        skip_context.close()

    # The first screen is short and search-first; full usage instructions live
    # in the shared footer instead of consuming space above the service cards.
    hero = page.locator("section.home-hero")
    assert hero.get_by_role("heading", name="¿Tu internet, banco o aplicación está fallando?").count() == 1
    assert hero.get_by_text("Busca servicios, consulta reportes", exact=False).count() == 1
    assert hero.get_by_role("button", name="Buscar").count() == 1
    assert hero.locator("#hero-search").count() == 1
    assert hero.locator("ol, .home-intro-steps").count() == 0
    assert hero.get_by_text("Servicios en catálogo").count() == 0
    assert hero.locator("dt").all_inner_texts() == ["Reportes (24h)", "Incidentes activos"]

    help_section = page.locator("footer #ayuda")
    assert help_section.get_by_role("heading", name="¿Cómo usar PulsoVE?").count() == 1
    footer_steps = help_section.locator("ol > li")
    assert footer_steps.count() == 3
    for word in ("1 · Busca", "2 · Revisa", "3 · Reporta"):
        assert footer_steps.get_by_text(word, exact=True).count() == 1
    assert page.locator("footer").get_by_role("link", name="Logos y créditos").get_attribute("href") == "/creditos-marcas"
    assert page.locator("header").get_by_text("Logos y créditos").count() == 0

    grid = page.locator("section[aria-labelledby='home-services-title'] ul")
    cards = grid.locator(":scope > li")
    assert cards.count() == 12, "12 featured services must be shown"
    assert page.get_by_text("El orden se actualiza cada minuto", exact=False).count() == 1
    assert cards.locator("article[data-rapid-surge]").count() == 12
    assert all(item in ("true", "false") for item in
               cards.locator("article[data-rapid-surge]").evaluate_all(
                   "(elements) => elements.map(el => el.dataset.rapidSurge)"))
    # A burst is a discovery signal, not a confirmed operational outage.
    for article in cards.locator("article[data-rapid-surge='true']").all():
        assert article.get_by_text("Reportes en aumento", exact=False).count() == 1


    # The international catalogue is visible on the index, not just in seed files.
    global_section = page.locator("section[aria-labelledby='global-platforms-title']")
    assert global_section.count() == 1
    assert global_section.locator("ul > li").count() == 48, "48 global services must appear in the homepage"
    for name in ("Cloudflare", "Gmail", "Outlook", "Fortnite"):
        assert global_section.get_by_role("link", name="Ver estado y reportes de " + name).count() == 1
    assert global_section.locator("img[alt^='Logotipo identificativo de']").count() >= 15


    # Top stripes were the unwanted decoration. Rounded corners and a soft shadow remain.
    for card in grid.locator("article.service-tile").all():
        appearance = card.evaluate("""(el) => {
            const s = getComputedStyle(el);
            return {border:s.borderTopWidth, radius:s.borderTopLeftRadius, shadow:s.boxShadow, gradient:s.backgroundImage};
        }""")
        assert appearance["border"] == "0px", appearance
        assert appearance["radius"] == "13px", appearance
        assert appearance["shadow"] != "none", appearance
        assert appearance["gradient"] == "none", appearance

    # Each product category has a distinct editorial accent; it is not uptime status.
    telecom = page.locator('article.service-tile[data-category="telecomunicaciones"]').first
    banking = page.locator('article.service-tile[data-category="banca-y-pagos"]').first
    assert telecom.count() and banking.count()
    assert telecom.evaluate("(el) => getComputedStyle(el).getPropertyValue('--tile-accent')") != banking.evaluate("(el) => getComputedStyle(el).getPropertyValue('--tile-accent')")
    sky_wash = telecom.locator("[data-card-logo]").evaluate("(el) => getComputedStyle(el).backgroundColor")
    gold_wash = banking.locator("[data-card-logo]").evaluate("(el) => getComputedStyle(el).backgroundColor")
    assert sky_wash != gold_wash, ("Category colors should feel visibly different", sky_wash, gold_wash)
    assert telecom.locator("[data-card-logo]").evaluate(
        "(el) => getComputedStyle(el).backgroundImage") == "none"
    # Ensure small category labels remain readable,
    # including the highlighted tile surface, without decorative top stripes.
    contrast_js = """(card) => {
      const channels = value => (value.match(/[0-9.]+/g) || []).slice(0, 3).map(Number);
      const luminance = value => {
        const rgb = channels(value).map(n => {
          const v = n / 255;
          return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      };
      const foreground = luminance(getComputedStyle(card.querySelector('[data-card-title] p')).color);
      const background = luminance(getComputedStyle(card).backgroundColor);
      return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
    }"""
    for theme in ("light", "dark"):
        page.evaluate("(theme) => document.documentElement.classList.toggle('dark', theme === 'dark')", theme)
        page.wait_for_timeout(250)
        for article in grid.locator("article.service-tile").all():
            ratio = article.evaluate(contrast_js)
            assert ratio >= 4.5, ("Category label contrast", theme, round(ratio, 2))
    page.evaluate("document.documentElement.classList.remove('dark')")
    page.wait_for_timeout(250)

    # One native detail link is stretched over each whole tile. The small
    # redundant "Ver ficha" CTA is gone. Report and favorite remain separate
    # controls, not nested within that link.
    assert page.get_by_text("Ver ficha", exact=False).count() == 0
    for article in grid.locator("article.service-tile").all():
        assert article.locator("[data-card-title]").first.is_visible()
        assert article.locator("[data-card-actions]").first.is_visible()
        detail_link = article.locator('a[aria-label^="Ver estado y reportes"]')
        assert detail_link.count() == 1
        assert detail_link.inner_text().strip() == article.locator("h3").inner_text().strip()
        assert detail_link.evaluate("(el) => getComputedStyle(el, '::after').position") == "absolute"
        assert detail_link.evaluate("(el) => getComputedStyle(el, '::after').cursor") == "pointer"
        assert article.locator("[data-card-actions]").evaluate("(el) => getComputedStyle(el).pointerEvents") == "none"
        for control in article.locator("[data-card-actions] a, [data-card-actions] button").all():
            assert control.evaluate("(el) => getComputedStyle(el).pointerEvents") == "auto"
        assert article.locator('a a, a button, button a').count() == 0

    # Empty data is not an alert. The full text should stand on its own,
    # without a tiny question-mark glyph that looks like a rendering error.
    neutral = grid.get_by_text("Sin datos suficientes", exact=True)
    assert neutral.count() >= 1
    for label in neutral.all():
        assert label.locator("..").locator("svg").count() == 0

    # Logos come from a reviewed, self-hosted allowlist; the browser must
    # never receive a broken external logo or a third-party tracking request.
    logo_images = grid.locator('img[alt^="Logotipo identificativo de"]')
    card_brands = grid.locator("h3").all_inner_texts()
    logo_sources = logo_images.evaluate_all("(nodes) => nodes.map(el => el.getAttribute('src'))")
    print("BRAND CARD DEBUG:", {"names": card_brands, "logo_src": logo_sources}, flush=True)
    assert logo_images.count() >= 5, "Expected verified company logos instead of monograms"
    for i in range(logo_images.count()):
        img = logo_images.nth(i)
        img.scroll_into_view_if_needed()
        img.evaluate("(el) => el.loading = 'eager'")
        img.evaluate("(el) => el.decode()")
        assert img.evaluate("(el) => el.complete && el.naturalWidth > 0"), (
            "Company logo failed to load: " + str(img.get_attribute("src"))
        )

    # Integration tests may have created disposable reports. Validate each
    # card against its REAL numeric total, rather than assuming an empty DB.
    for index in range(cards.count()):
        card = cards.nth(index)
        count = int(card.locator("span.font-mono.font-semibold").inner_text())
        chart = card.locator("svg[role='img']")
        empty = card.get_by_text("Sin reportes recientes")
        if count == 0:
            assert chart.count() == 0, "Zero-report service cannot show a fabricated curve"
            assert empty.count() == 1, "Zero-report service must show an honest empty state"
        else:
            assert chart.count() == 1, "Recorded activity must have a sparkline"
            assert empty.count() == 0, "Activity cannot be labelled as empty"

    for width in (320, 390, 768):
        page.set_viewport_size({"width": width, "height": 844})
        header_height = header.evaluate("(el) => Math.round(el.getBoundingClientRect().height)")
        assert header_height <= 56, ("Header must stay compact", width, header_height)
        switch_bounds = page.locator("header.pulsove-header button[aria-label^='Cambiar a modo']").bounding_box()
        assert switch_bounds is not None
        assert switch_bounds["x"] + switch_bounds["width"] <= width + 1, ("Theme icon off screen", width)
        assert header.locator("nav").evaluate("(el) => getComputedStyle(el).overflowX") == "auto"
        grid_columns = grid.evaluate("(el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length")
        assert grid_columns == 2, f"Expected 2 columns at {width}px, got {grid_columns}"
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        if overflow > 2:
            # Diagnosticar el elemento responsable, no ocultar el problema con overflow-x:hidden.
            offenders = page.evaluate("""() => [...document.body.querySelectorAll('*')]
              .map(el => {
                const rect = el.getBoundingClientRect();
                return {tag: el.tagName, className: typeof el.className === 'string'
                  ? el.className.slice(0, 90) : '', right: Math.round(rect.right),
                  left: Math.round(rect.left), scrollWidth: el.scrollWidth};
              })
              .filter(item => item.right > window.innerWidth + 2)
              .slice(0, 16)
            """)
            print("Responsive overflow offenders:", offenders)
        assert overflow <= 2, f"Horizontal overflow at {width}px: {overflow}px"
        geometry = cards.evaluate_all("""(items) => items.map(item => {
          const card = item.querySelector('article');
          const box = (node) => {
            const r = node.getBoundingClientRect();
            return {left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height};
          };
          return {
            article:box(card),
            link:box(card.querySelector('a[aria-label^="Ver estado y reportes"]')),
            toolbar:box(card.querySelector('[data-card-actions]')),
            title:box(card.querySelector('[data-card-title]')),
            logo:box(card.querySelector('[data-card-logo]')),
            chart:box(card.querySelector('[data-card-trend]')),
            alert:box(card.querySelector('a[aria-label^="Reportar falla"]')),
            star:box(card.querySelector('button[aria-label*="favoritos"]'))
          };
        })""")
        for rect in geometry:
            assert rect["title"]["top"] >= rect["link"]["top"] - 1, (width, "title must begin full-width card", rect)
            assert rect["title"]["width"] >= rect["article"]["width"] - 42, (width, "title too narrow", rect)
            assert rect["title"]["bottom"] <= rect["logo"]["top"] + 1, (width, "title/logo collision", rect)
            assert rect["link"]["bottom"] <= rect["toolbar"]["top"] + 1, (width, "toolbar must be beneath details", rect)
            assert rect["toolbar"]["bottom"] <= rect["article"]["bottom"] + 1, (width, "actions escape card", rect)
            assert rect["logo"]["bottom"] <= rect["chart"]["top"] + 30, (width, "logo/chart collision")
            assert rect["alert"]["right"] + 1 <= rect["star"]["left"], (width, "buttons collide")
            assert rect["chart"]["width"] >= rect["article"]["width"] - 42, (width, "chart too narrow")
            assert abs(rect["chart"]["height"] - 60) <= 1, (width, "chart heights differ")
        assert max(x["chart"]["width"] for x in geometry) - min(x["chart"]["width"] for x in geometry) < 1, (
            width, "Charts in a row must have identical widths"
        )

    # Regression contract for the requested soft corners and elevation at all
    # target widths. Never replace it with a colored border or top stripe.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        article = grid.locator("article.service-tile").first
        appearance = article.evaluate("""(el) => {
            const style = getComputedStyle(el);
            return {
              top: style.borderTopWidth,
              radius: style.borderTopLeftRadius,
              shadow: style.boxShadow,
              image: style.backgroundImage,
            };
        }""")
        assert appearance["top"] == "0px", (width, appearance)
        assert appearance["radius"] == "13px", (width, appearance)
        assert appearance["shadow"] != "none", (width, appearance)
        assert appearance["image"] == "none", (width, appearance)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), width

    article = grid.locator("article.service-tile").first
    default_shadow = article.evaluate("(el) => getComputedStyle(el).boxShadow")
    article.hover()
    page.wait_for_timeout(300)
    raised_shadow = article.evaluate("(el) => getComputedStyle(el).boxShadow")
    assert raised_shadow != default_shadow, "Hover must provide tactile elevation"
    assert article.evaluate(contrast_js) >= 4.5, "Hover category label must retain contrast"
    article.locator('a[aria-label^="Ver estado y reportes"]').focus()
    assert article.evaluate("(el) => el.matches(':focus-within')"), "Keyboard focus must reach the card"
    page.evaluate("document.documentElement.classList.add('dark')")
    dark_shadow = article.evaluate("(el) => getComputedStyle(el).boxShadow")
    assert dark_shadow != "none", "Dark mode should keep depth"
    page.wait_for_timeout(250)
    assert article.evaluate(contrast_js) >= 4.5, "Dark hover category must retain contrast"
    page.evaluate("document.documentElement.classList.remove('dark')")

    page.set_viewport_size({"width": 390, "height": 844})
    star = page.get_by_role("button", name="Añadir CANTV a favoritos")
    assert star.count() == 1
    star.click()
    selected = page.get_by_role("button", name="Quitar CANTV de favoritos")
    assert selected.get_attribute("aria-pressed") == "true"
    assert page.evaluate("JSON.parse(localStorage.getItem('pulsove:favorites:v1'))") == ["cantv"]
    page.reload(wait_until="networkidle")
    assert page.get_by_role("button", name="Quitar CANTV de favoritos").get_attribute("aria-pressed") == "true"

    # Same-document storage writes do not trigger the browser's 'storage'
    # event. A second control (or another widget) can announce the change.
    page.evaluate("""() => {
      localStorage.setItem('pulsove:favorites:v1', JSON.stringify([]));
      window.dispatchEvent(new Event('pulsove:favorites:change'));
    }""")
    assert page.get_by_role("button", name="Añadir CANTV a favoritos").get_attribute("aria-pressed") == "false"
    page.get_by_role("button", name="Añadir CANTV a favoritos").click()
    assert page.get_by_role("button", name="Quitar CANTV de favoritos").get_attribute("aria-pressed") == "true"

    # Keep visual evidence from the exact tested build, not mocked screenshots.
    Path("artifacts").mkdir(exist_ok=True)
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), ("onboarding overflow", width)
        hero.screenshot(path=f"artifacts/pulsove-onboarding-{width}.png", animations="disabled")
    page.set_viewport_size({"width": 390, "height": 844})

    page.locator("section[aria-labelledby='home-services-title']").screenshot(
        path="artifacts/pulsove-home-390.png", animations="disabled"
    )
    page.set_viewport_size({"width": 320, "height": 844})
    page.locator("section[aria-labelledby='home-services-title']").screenshot(
        path="artifacts/pulsove-home-320.png", animations="disabled"
    )

    for width in (768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        page.locator("section[aria-labelledby='home-services-title']").screenshot(
            path=f"artifacts/pulsove-home-{width}.png", animations="disabled"
        )

    page.set_viewport_size({"width": 390, "height": 844})
    link = page.get_by_role("link", name="Ver estado y reportes de CANTV")
    assert link.get_attribute("href") == "/servicios/cantv"
    # Click the empty lower-left part of the footer, outside both action
    # buttons. It must open the service even though the content link ends
    # above the footer. Verify real navigation, not just CSS declarations.
    first_article = link.locator("xpath=ancestor::article[1]")
    footer = first_article.locator("[data-card-actions]")
    footer_box = footer.bounding_box()
    assert footer_box is not None
    page.mouse.click(footer_box["x"] + 12, footer_box["y"] + footer_box["height"] / 2)
    page.wait_for_url("**/servicios/cantv", timeout=30000)
    assert page.get_by_role("heading", name="Acerca de la empresa y el servicio").count() == 1
    page.go_back(wait_until="networkidle")
    quick = page.get_by_role("link", name="Reportar falla de CANTV")
    assert quick.count() == 1
    assert quick.get_attribute("href") == "/servicios/cantv#reportar"
    assert "bg-red-600" in (quick.get_attribute("class") or ""), "Alert must have red danger styling"
    assert quick.evaluate("(el) => Math.round(el.getBoundingClientRect().width)") <= 40, "Quick report icon must be small"
    assert quick.inner_text().strip() == "!", "Exclamation icon should replace large report button"
    quick.click()
    page.wait_for_url("**/servicios/cantv*", timeout=30000)
    print("QUICK REPORT TARGET:", page.url, flush=True)
    assert page.url.split("#")[0].rstrip("/").endswith("/servicios/cantv")
    assert page.url.split("#")[-1] == "reportar", "Deep link must focus the form section"
    report_section = page.locator("#reportar")
    assert report_section.is_visible()
    page.wait_for_function("""() => {
      const anchor = document.getElementById('reportar');
      if (!anchor) return false;
      const rect = anchor.getBoundingClientRect();
      return rect.top < innerHeight - 50 && rect.bottom > 80;
    }""")
    assert report_section.get_by_role("heading", name="Reportar una falla de CANTV").count() == 1
    assert report_section.locator("select[name='issueTypeSlug']").count() == 1
    assert report_section.locator("select[name='stateCode']").count() == 1
    optional = report_section.locator("details")
    assert optional.count() == 1 and not optional.get_attribute("open")
    assert optional.get_by_text("Añadir detalles (opcional)").count() == 1
    assert report_section.locator("button[type='submit']").is_disabled()
    # Community messages are NOT outage reports. Every submission must
    # remain pending until a moderator approves it explicitly.
    comment_link = page.get_by_role("link", name="Leer o escribir comentarios")
    assert comment_link.count() == 1
    assert comment_link.get_attribute("href") == "#comentarios"
    community = page.locator("#comentarios")
    assert community.get_by_role("heading", name="Comentarios de la comunidad").count() == 1
    # Removal is a server-only operator action, never an unauthenticated
    # API method that lets visitors erase comments belonging to others.
    denied_remove = page.request.delete("http://127.0.0.1:3000/api/services/cantv/comments")
    assert denied_remove.status == 405, ("Anonymous comment deletion must not be exposed", denied_remove.status)
    assert community.get_by_text("no aumentan el contador de reportes de fallas", exact=False).count() == 1
    note_form = community.locator("form")
    assert note_form.locator("textarea[maxlength='500']").count() == 1
    submit_comment = note_form.get_by_role("button", name="Enviar comentario")
    assert submit_comment.is_disabled()
    note_form.locator("textarea").fill("Desde esta mañana tengo interrupciones intermitentes del servicio; vuelve al cabo de unos minutos.")
    assert submit_comment.is_disabled(), "Privacy acknowledgement must be required"
    note_form.locator("input[type=checkbox]").check()
    with page.expect_response(lambda response: response.request.method == "POST" and
                              response.url.endswith("/api/services/cantv/comments"), timeout=20000) as pending_response:
        submit_comment.click()
    response = pending_response.value
    assert response.status == 201, ("Comment submission", response.status, response.text())
    community.get_by_role("status").wait_for(state="visible", timeout=15000)
    assert "pendiente de revisión" in community.get_by_role("status").inner_text().lower()
    assert community.locator("ul[aria-label='Comentarios publicados'] li").count() == 0

    # Interactive, truthful service detail uses actual PostgreSQL buckets.
    assert page.get_by_role("heading", name="Acerca de la empresa y el servicio").count() == 1
    top_issues = page.locator("section[aria-labelledby='top-issues-title']")
    assert top_issues.get_by_role("heading", name="Problemas más reportados").count() == 1
    assert top_issues.get_by_text("no fueron marcados como sospechosos", exact=False).count() == 1
    for period in ("24 horas", "7 días", "30 días"):
        button = top_issues.get_by_role("button", name=period)
        assert button.count() == 1
        button.click()
        assert button.get_attribute("aria-pressed") == "true", period
        assert top_issues.get_by_role("status").count() == 1, "No fabricated ranks on empty seed"
        assert top_issues.locator("ol[aria-label='Tres tipos de falla más reportados'] li").count() == 0
    top_issues.get_by_role("button", name="24 horas").click()

    history = page.locator("section[aria-labelledby='history-chart-title']")
    assert history.count() == 1
    assert history.get_by_role("button", name="90d").count() == 1
    assert history.get_by_role("button", name="Barras").count() == 1
    assert history.get_by_role("button", name="Área").count() == 1
    assert history.get_by_text("Sin reportes registrados en este periodo").count() == 1
    # A range brush with no plotted points is a non-functional control.
    # The date picker and keyboard interval navigation remain available.
    assert history.get_by_role("button", name="Explorar rango / zoom").is_disabled()
    previous = history.get_by_role("button", name="← Anterior")
    next_interval = history.get_by_role("button", name="Siguiente →")
    picker = history.locator("select")
    assert picker.input_value() == "23"
    assert next_interval.is_disabled()
    previous.click()
    assert picker.input_value() == "22"
    next_interval.click()
    assert picker.input_value() == "23"

    history.get_by_role("button", name="90d").click()
    assert history.get_by_role("button", name="90d").get_attribute("aria-pressed") == "true"
    assert history.locator("select option").count() == 90
    history.get_by_role("button", name="Barras").click()
    assert history.get_by_role("button", name="Barras").get_attribute("aria-pressed") == "true"
    history.get_by_role("button", name="7d").click()
    assert history.locator("select option").count() == 7
    assert history.get_by_text("Sin observaciones de incidentes registrados").count() == 1
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), ("real detail overflow", width)


    # Directory favorites use the same browser-local storage as home cards.
    # All directory entries can now be starred, including those not featured.
    directory = page.goto("http://127.0.0.1:3000/servicios", wait_until="networkidle", timeout=60000)
    assert directory and directory.status == 200
    assert page.locator('select[name="sort"]').input_value() == "activity"
    assert page.get_by_text("El orden se actualiza cada minuto", exact=False).count() == 1
    assert page.locator("[data-directory-grid] > li[data-rapid-surge]").count() >= 579
    # The entire directory now carries the same reviewed brand identity as
    # the homepage. Quick reports are independent links, not nested actions.
    assert page.locator("[data-directory-grid] [data-directory-brand]").count() >= 579
    assert page.locator("[data-directory-grid] a[aria-label^='Reportar falla de']").count() >= 579
    for name in ("CANTV", "Mercantil", "SENIAT"):
        entry = page.locator("[data-directory-grid] > li").filter(
            has=page.get_by_role("link", name="Ver estado y reportes de " + name)
        )
        assert entry.count() == 1, name
        assert entry.get_by_role("link", name="Ver estado y reportes de " + name).inner_text().strip() == name
        logo = entry.locator("img[alt='Logotipo identificativo de " + name + "']")
        assert logo.count() == 1, name
        logo.scroll_into_view_if_needed()
        logo.evaluate("(el) => el.decode()")
        assert logo.evaluate("(el) => el.complete && el.naturalWidth > 0"), name
        report = entry.get_by_role("link", name="Reportar falla de " + name)
        assert report.get_attribute("href") == "/servicios/" + (
            "banco-de-venezuela" if name == "Banco de Venezuela" else
            {"CANTV": "cantv", "Mercantil": "mercantil", "SENIAT": "seniat"}[name]
        ) + "#reportar"
    assert page.locator("[data-directory-grid] a a, [data-directory-grid] a button").count() == 0

    only = page.locator("[data-favorites-only]")
    assert only.count() == 1
    assert only.get_attribute("aria-pressed") == "false"
    page.evaluate("""() => {
      localStorage.setItem('pulsove:favorites:v1', '[]');
      window.dispatchEvent(new Event('pulsove:favorites:change'));
    }""")
    assert "(0)" in only.inner_text()
    only.click()
    assert page.get_by_text("No hay favoritos en estos resultados").count() == 1
    page.get_by_role("button", name="Mostrar todos").click()
    assert only.get_attribute("aria-pressed") == "false"

    star = page.get_by_role("button", name="Añadir CANTV a favoritos")
    assert star.count() == 1
    star.click()
    assert "(1)" in only.inner_text()
    only.click()
    assert only.get_attribute("aria-pressed") == "true"
    assert page.locator("[data-directory-grid] > li").count() == 1
    assert "Mostrando 1 de" in page.locator("[data-directory-results]").inner_text()

    # The blank footer of a directory tile is also a native detail link,
    # but clicking its star must never navigate.
    tile = page.locator("[data-directory-grid] > li").first
    footer = tile.locator(".directory-favorite-action")
    area = footer.bounding_box()
    assert area is not None
    page.mouse.click(area["x"] + 8, area["y"] + area["height"] / 2)
    page.wait_for_url("**/servicios/cantv", timeout=30000)
    assert page.get_by_role("heading", name="Acerca de la empresa y el servicio").count() == 1

    page.goto("http://127.0.0.1:3000/servicios", wait_until="networkidle", timeout=60000)
    page.get_by_role("button", name="Lista", exact=True).click()
    assert page.locator("[data-directory-list] > li").count() >= 579
    assert page.locator("[data-directory-list] > li[data-rapid-surge]").count() >= 579
    assert page.locator("[data-directory-list] [data-directory-brand]").count() >= 579
    assert page.locator("[data-directory-list] a[aria-label^='Reportar falla de']").count() >= 579
    assert page.locator("[data-directory-list] a a, [data-directory-list] a button").count() == 0
    list_report = page.get_by_role("link", name="Reportar falla de CANTV", exact=True)
    assert list_report.evaluate("(el) => getComputedStyle(el).pointerEvents") == "auto"
    list_report.click()
    page.wait_for_url("**/servicios/cantv#reportar", timeout=30000)
    page.go_back(wait_until="networkidle")
    if page.locator("[data-directory-list]").count() == 0:
        page.get_by_role("button", name="Lista", exact=True).click()

    only = page.locator("[data-favorites-only]")
    only.click()
    assert page.locator("[data-directory-list] > li").count() == 1
    page.get_by_role("button", name="Quitar CANTV de favoritos").click()
    assert page.get_by_text("No hay favoritos en estos resultados").count() == 1
    assert "(0)" in only.inner_text()
    page.get_by_role("button", name="Mostrar todos").click()
    assert page.locator("[data-directory-list] > li").count() >= 579
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        if overflow > 2:
            offending = page.evaluate("""() => [...document.querySelectorAll('body *')]
              .filter(el => el.getBoundingClientRect().right > innerWidth + 2)
              .slice(0, 8).map(el => ({tag: el.tagName, className: String(el.className).slice(0, 120),
                right: Math.round(el.getBoundingClientRect().right)}))""")
            raise AssertionError(("directory horizontal overflow", width, overflow, offending))
    page.set_viewport_size({"width": 390, "height": 844})
    page.screenshot(path="artifacts/pulsove-directory-390.png", full_page=False, animations="disabled")

    # Regional scope: a Chile-only listing must never claim that reports
    # from the Venezuela-only geographic form measure Chilean availability.
    page.goto("http://127.0.0.1:3000/servicios/movistar-chile", wait_until="networkidle", timeout=60000)
    assert page.get_by_role("heading", name="Movistar Chile", exact=True).count() == 1
    assert page.get_by_text("no representa un monitoreo local", exact=False).count() == 1
    assert page.get_by_text("estados de Venezuela", exact=False).count() >= 1
    page.goto("http://127.0.0.1:3000/servicios/bancoestado", wait_until="networkidle", timeout=60000)
    assert page.get_by_role("heading", name="BancoEstado", exact=True).count() == 1
    page.goto("http://127.0.0.1:3000/servicios/aba-cantv", wait_until="networkidle", timeout=60000)
    assert page.get_by_role("heading", name="ABA CANTV", exact=True).count() == 1

    # If a saved card disappears, focus returns to the filter, not the document.
    keyboard_context = browser.new_context(viewport={"width": 390, "height": 844})
    favorites_page = keyboard_context.new_page()
    favorites_url = "http://127.0.0.1:3000/servicios?q=CANTV"
    favorites_page.goto(favorites_url, wait_until="networkidle", timeout=45000)
    toggle = favorites_page.locator("[data-favorites-only]")
    favorites_page.get_by_role("button", name="Añadir CANTV a favoritos", exact=True).click()
    toggle.click()
    remove = favorites_page.get_by_role("button", name="Quitar CANTV de favoritos", exact=True)
    remove.focus()
    remove.press("Enter")
    favorites_page.get_by_text("No hay favoritos en estos resultados").wait_for()
    assert toggle.evaluate("(el) => el === document.activeElement"), "Focus lost on removal"
    favorites_page.get_by_role("button", name="Mostrar todos", exact=True).press("Enter")
    assert toggle.get_attribute("aria-pressed") == "false"
    assert toggle.evaluate("(el) => el === document.activeElement"), "Focus lost on reset"

    favorites_page.get_by_role("button", name="Añadir CANTV a favoritos", exact=True).click()
    toggle.click()
    remove.focus()
    other_tab = keyboard_context.new_page()
    other_tab.goto(favorites_url, wait_until="networkidle", timeout=45000)
    other_tab.get_by_role("button", name="Quitar CANTV de favoritos", exact=True).click()
    favorites_page.get_by_text("No hay favoritos en estos resultados").wait_for()
    assert toggle.evaluate("(el) => el === document.activeElement"), "Focus lost after a change in another tab"
    keyboard_context.close()

    # An empty directory search must provide a native way to clear URL filters.
    for enabled_js in (True, False):
        empty_context = browser.new_context(
            viewport={"width": 390, "height": 844}, java_script_enabled=enabled_js,
        )
        empty_page = empty_context.new_page()
        empty_response = empty_page.goto(
            "http://127.0.0.1:3000/servicios?q=zz-pulsove-sin-resultados&category=telecomunicaciones&status=outage_detected&sort=stability",
            wait_until="domcontentloaded", timeout=45000,
        )
        assert empty_response and empty_response.status == 200
        assert empty_page.get_by_text("Ningún servicio coincide con estos filtros.").is_visible()
        empty_page.get_by_role("link", name="Quitar filtros", exact=True).click(timeout=5000)
        empty_page.wait_for_url("**/servicios")
        assert empty_page.locator("#q").input_value() == ""
        assert empty_page.locator("#category").input_value() == ""
        assert empty_page.locator("#status").input_value() == ""
        assert empty_page.locator("#status option[value=normal]").count() == 0
        assert empty_page.locator("#estado-directorio-ayuda").is_visible()
        assert empty_page.locator("#sort").input_value() == "activity"
        assert empty_page.locator("[data-directory-grid] > li").count() >= 579
        empty_context.close()

    # Email links carry credentials only as client-side fragments; they must
    # not be serialized into HTML or remain in browser history after hydration.
    fake_email_token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.signature123"
    for route, title in (
        ("verificar", "Verificar correo"),
        ("restablecer", "Establecer nueva contraseña"),
    ):
        response = page.goto(
            "http://127.0.0.1:3000/cuenta/" + route + "#token=" + fake_email_token,
            wait_until="networkidle", timeout=60000,
        )
        assert response and response.status == 200
        page.wait_for_function("location.hash === ''", timeout=15000)
        assert fake_email_token not in page.url
        assert fake_email_token not in page.content(), "Credential serialized into page HTML"
        assert page.get_by_role("heading", name=title, exact=True).count() == 1

    # Microsoft can publish long, unbroken RSS tokens. Deliberately inject them
    # into the rendered cards and verify the actual layout at narrow widths.
    page.goto("http://127.0.0.1:3000/", wait_until="networkidle", timeout=60000)
    microsoft_cards = page.locator("section[aria-labelledby='microsoft-official-status'] li")
    assert microsoft_cards.count() >= 1, "Expected Microsoft official status cards"
    for card in microsoft_cards.all():
        card.locator("p").first.evaluate("(el) => el.textContent = 'W'.repeat(450)")
        card.locator("a").evaluate("(el) => el.textContent = 'X'.repeat(450)")
    for width in (320, 390):
        page.set_viewport_size({"width": width, "height": 844})
        for card in microsoft_cards.all():
            for element in (card, card.locator("p").first, card.locator("a")):
                rect = element.bounding_box()
                assert rect is not None
                assert rect["x"] >= -1 and rect["x"] + rect["width"] <= width + 1, (
                    "Microsoft RSS overflow", width, rect,
                )
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), (
            "Microsoft RSS page overflow", width,
        )

    # An unmatched URL must offer recovery without redirecting or indexing it.
    response = page.goto(
        "http://127.0.0.1:3000/pulsove-qa-pagina-inexistente",
        wait_until="domcontentloaded",
        timeout=45000,
    )
    assert response and response.status == 404
    recovery = page.get_by_role("region", name="Página no encontrada")
    assert recovery.get_by_role("heading", name="Página no encontrada").count() == 1
    assert any(
        "noindex" in (tag.get_attribute("content") or "").lower()
        for tag in page.locator('meta[name="robots"]').all()
    ), "A missing route must not be indexed"
    assert recovery.get_by_role("link", name="Volver al inicio").get_attribute("href") == "/"
    directory = recovery.get_by_role("link", name="Ir al directorio de servicios")
    assert directory.get_attribute("href") == "/servicios"
    directory.click()
    page.wait_for_url("**/servicios")

    print("Mobile cards responsive; quick report links to real protected service form; optional fields collapsed; favorites persist.")
    browser.close()
