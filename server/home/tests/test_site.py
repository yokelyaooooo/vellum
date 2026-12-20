"""Run against a local production build, or set HOME_URL for a deployed build."""

import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Homepage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url = os.getenv("HOME_URL")
        if not cls.url:
            handler = partial(QuietHandler, directory=str(PROJECT / "dist"))
            server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            cls.addClassCleanup(server.server_close)
            cls.addClassCleanup(server.shutdown)
            cls.url = f"http://127.0.0.1:{server.server_port}/"
        driver = sync_playwright().start()
        cls.addClassCleanup(driver.stop)
        cls.browser = driver.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def open(self, width=1440, height=900, reduced=False, touch=False):
        page = self.browser.new_page(
            viewport={"width": width, "height": height}, has_touch=touch,
            is_mobile=touch, reduced_motion="reduce" if reduced else "no-preference",
            locale="zh-CN",
        )
        problems = []
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.on("response", lambda r: problems.append(f"{r.status}: {r.url}") if r.status >= 400 else None)
        self.addCleanup(self.assertEqual, problems, [])
        self.addCleanup(page.close)
        response = page.goto(self.url, wait_until="networkidle")
        self.assertEqual(response.status, 200, "The homepage hasn't been built or served")
        expect(page.get_by_role("heading", name="Yokel", exact=True)).to_be_visible()
        self.assertTrue(page.evaluate("document.documentElement.scrollWidth === innerWidth"))
        return page

    def test_release_scope_and_images(self):
        page = self.open()
        for url in page.evaluate("performance.getEntriesByType('resource').map(e => e.name)"):
            if url.startswith("data:"):
                continue
            self.assertEqual(urlparse(self.url).netloc, urlparse(url).netloc)
            self.assertTrue(urlparse(url).path.startswith("/_yokel/"), url)
        self.assertGreaterEqual(page.locator("main img").count(), 6)
        self.assertTrue(page.evaluate("[...document.images].every(i => i.complete && i.naturalWidth > 0)"))
        self.assertNotIn("/isrvd", page.content())
        expect(page.locator("#sound")).to_have_attribute("aria-pressed", "false")
        page.locator("#sound").click()
        expect(page.locator("#sound")).to_have_attribute("aria-pressed", "true")
        page.locator("#sound").click()
        expect(page.locator("#sound")).to_have_attribute("aria-pressed", "false")

    def test_offline_copy(self):
        html = PROJECT / "Yokel.html"
        self.assertTrue(html.is_file(), "Build the offline copy alongside dist/")
        page = self.browser.new_page(offline=True, viewport={"width": 1280, "height": 720})
        self.addCleanup(page.close)
        errors = []
        page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(html.as_uri(), wait_until="networkidle")
        for width, height in ((1280, 720), (390, 844)):
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_function("""() => [...document.images].every(i =>
                i.currentSrc.startsWith('data:') && i.complete && i.naturalWidth > 0
            ) && document.querySelector('#sky img').currentSrc.endsWith('-tall.webp')
                === (innerWidth <= innerHeight)""", timeout=5000)
            page.locator("#cat").click()
            expect(page.locator("#constellation")).to_be_visible()
            page.keyboard.press("Escape")
        page.locator("#play").click()
        expect(page.locator("#pause")).to_be_visible()
        page.wait_for_function("Number(document.querySelector('#seek').value) > 0.2")
        self.assertEqual(errors, [])

    def test_film_controls_and_return(self):
        page = self.open()
        page.locator("#play").click()
        expect(page.locator("#pause")).to_be_visible()
        page.wait_for_function("Number(document.querySelector('#seek').value) > 0.2")
        page.locator("#pause").click()
        expect(page.locator("#pause")).to_have_accessible_name("继续播放")
        page.locator("#seek").focus()
        page.keyboard.press("End")
        expect(page.locator("#chapter")).to_contain_text("星环")
        page.keyboard.press("Home")
        expect(page.locator("#chapter")).to_contain_text("日食")
        page.locator("#pause").click()
        expect(page.locator("#pause")).to_have_accessible_name("暂停")
        page.keyboard.press("Escape")
        expect(page.locator("#play")).to_be_visible()
        page.locator("#about").click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).not_to_be_visible()
        expect(page.locator("#about")).to_be_focused()

    def test_complete_film_and_replay(self):
        page = self.open(960, 600)
        page.locator("#sound").click()
        page.locator("#play").click()
        for line in ("小羊问", "小猫轻轻", "另一片银河"):
            expect(page.locator("#verse")).to_contain_text(line, timeout=14000)
        expect(page.locator("#play-label")).to_have_text("重播序章", timeout=10000)
        expect(page.locator("#chapter")).to_contain_text("星环")
        page.locator("#play").click()
        expect(page.locator("#chapter")).to_contain_text("日食")
        expect(page.locator("#pause")).to_have_accessible_name("暂停")
        page.locator("#exit").click()
        expect(page.locator("#play")).to_be_visible()

    def test_manual_navigation(self):
        page = self.open(1280, 720)
        page.keyboard.press("ArrowRight")
        expect(page.locator("#chapter")).to_contain_text("极光")
        page.locator("#next").click()
        expect(page.locator("#chapter")).to_contain_text("星环")
        page.locator("#previous").click()
        expect(page.locator("#chapter")).to_contain_text("极光")
        page.keyboard.press("Home")
        expect(page.locator("#chapter")).to_contain_text("日食")
        page.mouse.wheel(0, 710)
        expect(page.locator("#chapter")).to_contain_text("极光")

    def test_interrupt_playback_mid_chapter(self):
        page = self.open(1280, 720)
        page.locator("#play").click()
        page.locator("#seek").evaluate("""s => {
          s.value = '8'
          s.dispatchEvent(new Event('input', { bubbles: true }))
        }""")
        expect(page.locator("#pause")).to_have_accessible_name("继续播放")
        self.assertEqual(page.locator(".tail").evaluate("el => el.getAnimations().length"), 0)
        page.mouse.move(120, 160)
        page.mouse.wheel(0, 60)
        expect(page.locator("body")).to_have_attribute("data-mode", "explore")
        page.wait_for_function("Math.abs(scrollY - innerHeight) <= 1", timeout=4000)
        expect(page.locator("#chapter")).to_contain_text("极光")

    def test_reduced_motion_wish_and_held_arrow(self):
        page = self.open(1280, 720, reduced=True)
        page.mouse.click(240, 140)
        expect(page.locator(".wish")).to_be_visible(timeout=1000)
        page.locator("#wish-area").focus()
        page.keyboard.press("Enter")
        expect(page.locator(".wish").last).to_be_visible(timeout=1000)
        page.keyboard.down("ArrowRight")
        page.keyboard.down("ArrowRight")
        page.keyboard.up("ArrowRight")
        expect(page.locator("#chapter")).to_contain_text("极光")

    def test_touch_and_reduced_motion(self):
        page = self.open(390, 844, reduced=True, touch=True)
        animals = [page.locator("#lamb"), page.locator("#cat")]
        for animal in animals:
            box = animal.bounding_box()
            self.assertGreaterEqual(min(box["height"], box["width"]), 44)
            animal.tap()
            expect(page.locator("#constellation")).to_be_visible()
            expect(animal).to_have_attribute("aria-pressed", "true")
        animals[1].tap()
        expect(page.locator("#constellation")).not_to_be_visible()
        page.locator("#next").tap()
        expect(page.locator("#chapter")).to_contain_text("极光")
        page.locator("#next").tap()
        expect(page.locator("#chapter")).to_contain_text("星环")
        page.locator("#about").tap()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.locator("#close-about").tap()
        expect(page.get_by_role("dialog")).not_to_be_visible()


if __name__ == "__main__":
    unittest.main()
