#!/bin/bash
# freeze.sh <folder>: a copy of the built site, so tests can run on it while the work goes on:  CL_SITE=<folder> python3 tests/e2e.py
cd "$(dirname "$0")/.." && mkdir -p "$1" && cp index.html sw.js manifest.webmanifest *.png "$1"/ && echo "$1"
