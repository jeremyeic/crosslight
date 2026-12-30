#!/usr/bin/env python3
"""src/icon.png from tools/icon.html, 1024 x 1024 without see-through parts."""
import os
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); g = b.new_page(viewport={'width': 1024, 'height': 1024}); g.goto('file://' + R + '/tools/icon.html'); g.screenshot(path=R + '/src/icon.png'); b.close()
