#!/bin/bash
# run.sh <file.js> ["head js"] [extra src files...]: the engine, then any extra source files, then one test file, in macOS's jsc
cd "$(dirname "$0")/.." || exit 1
F=$1; H=$2; shift; shift
T=$(mktemp -t crosslight).js; { echo "$H"; cat src/engine.js; for s in "$@"; do cat "src/$s"; done; cat "tests/$F"; } > "$T"
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc "$T"; R=$?; rm -f "$T"; exit $R
