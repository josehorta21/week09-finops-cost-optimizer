"""Run with python3 tests/browser.py after installing Playwright and Chromium."""
import csv
import functools
import http.server
import io
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = [(1920, 1080), (1440, 900), (1024, 768), (900, 768),
             (768, 1024), (390, 844), (360, 800), (320, 700)]
MAX = {"users": 10_000_000, "requests": 100_000_000, "nat": 51_200,
       "cross": 20_480, "egress": 10_240, "storage": 51_200}


class SilentHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def layout(page):
    problems = page.evaluate("""() => {
      const bad = [];
      const all = s => [...document.querySelectorAll(s)].filter(el=>el.getClientRects().length);
      const root = document.documentElement;
      if (root.scrollWidth > root.clientWidth+1) bad.push('document width');
      for (let el of all('.key,.metric strong,.caption,.lever,.table-row,.legend,.group-name,nav,.btn,.arch-box,.zone,.field,.preview,.modal-foot,.flow-note')) {
        const r = el.getBoundingClientRect();
        if (el.clientWidth && el.scrollWidth>el.clientWidth+1 || r.left<0 || r.right>innerWidth+1) bad.push(el.className);
      }
      for (let row of all('.lever,.table-row,.panel-head,.actions,nav,.preview,.key,.metrics')) {
        const cells = [...row.children].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect());
        cells.forEach((a,i)=>cells.slice(i+1).forEach(b=>{
          if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
              Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) bad.push('overlap in '+row.className);
        }));
      }
      const labels = all('.group-name').map(el=>el.getBoundingClientRect());
      if(labels.some((l,i)=>i && l.left<labels[i-1].right)) bad.push('bar labels');
      if(/NaN|Infinity|undefined/.test(document.body.innerText)) bad.push('invalid value');
      if (all('.bar-column').some(b => b.getBoundingClientRect().height>document.querySelector('#chart').clientHeight+1)) bad.push('bar overflow');
      return bad;
    }""")
    assert not problems, (page.viewport_size, problems, page.url)


def verify(browser, base_url, width, height):
    mobile = width < 500
    context = browser.new_context(viewport=dict(width=width, height=height),
                                  is_mobile=mobile, has_touch=mobile,
                                  accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(4000)
    issues, responses = [], []
    page.on("console", lambda log: issues.append(log.text) if log.type in ("error", "warning") else None)
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("requestfailed", lambda req: issues.append(req.url))
    page.on("response", lambda res: responses.append((res.status, res.url.rsplit("/", 1)[-1])))
    page.goto(base_url, wait_until="load")
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.fonts.check('14px Inter') && document.fonts.check('700 14px Inter')")
    text = page.inner_text
    click = page.click
    assert text("#baseline") == "$1,551.29" and text("#optimized") == "$973.55"
    assert text("#percent") == "37.24%" and text("#unit") == "$0.649"
    assert page.locator(".bar-column").count() == 10
    layout(page)
    click("#reset")
    assert text("#savings") == "$0.00" and text("#baseline") == text("#optimized")
    assert not page.locator("input[role=switch]:checked").count()
    for i, value in enumerate(["$1,270.97", "$1,183.37", "$1,079.69", "$999.41", "$973.55"]):
        click(f"#toggle-{i}")
        assert text("#optimized") == value
        amounts = [round(float(text("#"+k).replace(",", "")[1:])*100) for k in ("baseline", "optimized", "savings")]
        assert amounts[0] == amounts[1] + amounts[2]
    click("#all")
    assert text("#optimized") == "$1,551.29"
    click("#all")
    assert text("#annual") == "$6,932.88"
    click('[data-months="12"]')
    assert "$6,842.88" in page.locator(".group").first.get_attribute("aria-label")
    layout(page)
    click('[data-row="2"]')
    assert page.locator("#row-2").evaluate("el=>el.open")
    assert "$138.24" in text("#row-2")
    for i in [0, 1, 3, 4]:
        click(f"#row-{i} summary")
    assert page.locator(".item:visible").count() == 18
    layout(page)
    click("#swap")
    assert text("#unit") == "$0.0195"
    click("#swap")
    click("#edit")
    layout(page)
    page.locator("#range-egress").press("Home")
    assert page.input_value("#in-egress") == "0"
    page.locator("#range-egress").press("End")
    assert page.input_value("#in-egress") == "10240"
    click("#default")
    click("#allowance")
    assert text("#pop-base") == "$1,560.29"
    click("#allowance")
    click("#zero")
    assert text("#pop-base") == "$1,185.13" and text("#pop-opt") == "$791.35"
    click("#done")
    assert text("#unit") == "—"
    click("#swap")
    assert text("#unit") == "—"
    click("#edit")
    for k, limit in MAX.items():
        field = page.locator("#in-"+k)
        for raw, expected in [("-123", 0), ("", 0), ("9999999999", limit), (str(limit), limit)]:
            field.fill(raw)
            field.blur()
            assert int(field.input_value()) == expected, (width, k, raw)
    assert text("#pop-base") == "$6,126.29" and text("#pop-opt") == "$3,370.40"
    click("#done")
    assert "10,000,000" in text("#users-label")
    layout(page)
    click("#edit")
    page.fill("#in-requests", "1")
    click("#done")
    click("#swap")
    layout(page)
    click("#reset")
    click("#all")
    with page.expect_download() as event:
        click("#export")
    rows = list(csv.reader(io.StringIO(event.value.path().read_text(encoding="utf-8-sig"))))
    assert rows[19] == ["Total", "Monthly", "1551.29", "973.55", "577.74"]
    for view in ("architecture", "audit", "calculator"):
        click(f'nav a[href="#{view}"]')
        page.wait_for_selector("#page-"+view+":visible")
        layout(page)
    assert page.evaluate("performance.getEntriesByType('navigation').length") == 1
    assert all(code < 400 for code, _ in responses), responses
    assert {"model.js", "app.js", "style.css", "mark.svg", "inter-400.woff", "inter-700.woff"} <= {u for _, u in responses}
    assert not issues, issues
    nav = page.evaluate("Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)")
    print(f"PASS {width}x{height} | {len(responses)} responses | load {nav} ms | console clean")
    context.close()


def main():
    handler = functools.partial(SilentHandler, directory=str(ROOT / "public"))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            print("Chromium", browser.version)
            for width, height in VIEWPORTS:
                verify(browser, f"http://127.0.0.1:{server.server_port}/", width, height)
            browser.close()
        server.shutdown()


if __name__ == "__main__":
    main()
