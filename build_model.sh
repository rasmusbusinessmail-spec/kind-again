#!/bin/sh
# Retrains everything and puts the new numbers in the app. Takes about 30 seconds after the first download.
set -e; cd "$(dirname "$0")"; mkdir -p out
KIND_OUT=out KIND_CACHE=cache python3 notebook/build.py
{ printf '(function(r){var m='; cat out/model.json; printf ';if(typeof module==="object")module.exports=m;else r.KIND_MODEL=m})(this);\n'; } > web/model.js
cp out/parity.json tests/parity.json
