"""Offline browser regression checks. Run with Python and Playwright for Chromium."""

import os
from pathlib import Path
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


SITE = Path(__file__).resolve().parents[1]
SUBFOLDER = "http://line-break-leap.test/hackathon/"


class SiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),
            args=["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND"],
        )
        cls.addClassCleanup(cls.browser.close)

    def test_phone_file(self):
        context = self.browser.new_context(
            viewport={"width": 360, "height": 640},
            is_mobile=True,
            has_touch=True,
            reduced_motion="reduce",
        )
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto((SITE / "index.html").as_uri())

        def check_phone_layout():
            self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), 360)
            tips = page.locator("#instructions").bounding_box()
            for name in ("Walk left", "Jump", "Walk right"):
                button = page.get_by_role("button", name=name).bounding_box()
                self.assertGreaterEqual(button["y"], 0)
                self.assertLessEqual(button["y"] + button["height"], 640)
                self.assertLessEqual(button["y"] + button["height"], tips["y"])
                self.assertGreaterEqual(button["width"], 44)
                self.assertGreaterEqual(button["height"], 44)
            walker = page.locator(".walker").bounding_box()
            glyph = page.locator(".player-glyph").bounding_box()
            self.assertGreater(walker["width"], 14)
            self.assertGreaterEqual(walker["height"], 23)
            self.assertLess(walker["y"] + walker["height"], glyph["y"])

        check_phone_layout()
        expect(page.locator("#margin-handle #width-value")).to_have_text("6")
        page.get_by_role("button", name="Rewrap text to 10 characters").tap()
        expect(page.get_by_role("button", name="Rewrap text to 6 characters")).to_be_visible()
        expect(page.locator("#play-cue")).to_have_text("Use the arrow buttons to walk and jump.")
        expect(page.locator("#margin-handle #width-value")).to_have_text("10")
        check_phone_layout()
        page.get_by_role("button", name="Walk right").tap()
        expect(page.get_by_role("status")).to_contain_text("Row 1, column 2")
        for level in (2, 3):
            page.get_by_role("button", name="Show a solution").tap()
            expect(page.locator("#level")).to_have_text(f"Level {level} of 3")
            page.locator("#margin-handle").press("End")
            self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), 360)

    def test_subfolder_with_keyboard_and_drag(self):
        context = self.browser.new_context(viewport={"width": 1440, "height": 900})
        self.addCleanup(context.close)
        requests = []

        def serve_copy(route):
            url = route.request.url
            requests.append(urlsplit(url).path)
            content = {
                SUBFOLDER: ("index.html", "text/html"),
                SUBFOLDER + "styles.css": ("styles.css", "text/css"),
            }.get(url)
            if content is None:
                route.abort()
                return
            filename, content_type = content
            route.fulfill(path=SITE / filename, content_type=content_type)

        context.route("**/*", serve_copy)
        page = context.new_page()
        page.goto(SUBFOLDER)
        expect(page).to_have_title(page.get_by_role("heading", level=1).inner_text())
        self.assertIn("/hackathon/styles.css", requests)
        self.assertFalse(any(path.endswith("/favicon.ico") for path in requests))

        page.keyboard.press("Tab")
        expect(page.locator("#width")).to_be_focused()
        page.keyboard.press("Tab")
        rewrap = page.get_by_role("button", name="Rewrap text to 10 characters")
        expect(rewrap).to_be_focused()
        page.keyboard.press("Enter")
        page.keyboard.press("ArrowRight")
        expect(page.get_by_role("status")).to_contain_text("Row 1, column 2, width 10")
        page.get_by_role("button", name="Restart level").click()

        margin = page.locator("#margin-handle")
        grip = margin.bounding_box()
        cell = page.locator("#ruler").bounding_box()["width"] / 10
        x, y = grip["x"] + grip["width"] / 2, grip["y"] + grip["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + cell, y)
        page.mouse.up()
        expect(margin.locator("output")).to_have_text("7")
        expect(margin).to_have_attribute("aria-valuetext", "7 characters")
        self.assertAlmostEqual(margin.bounding_box()["x"], grip["x"] + cell, delta=1)
        page.keyboard.press("End")
        expect(margin.locator("output")).to_have_text("10")


if __name__ == "__main__":
    unittest.main()
