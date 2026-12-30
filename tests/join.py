#!/usr/bin/env python3
"""Puts pictures side by side: join.py out.png a.png b.png ..."""
import sys
from PIL import Image
ims = [Image.open(p).convert('RGB') for p in sys.argv[2:]]; o = Image.new('RGB', (sum(i.width for i in ims) + 10 * (len(ims) - 1), max(i.height for i in ims)), 'white'); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.width + 10
o.save(sys.argv[1])
