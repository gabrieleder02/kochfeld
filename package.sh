#!/bin/bash
# Baut das Netlify-Paket: out/kochfeld-netlify.zip → app.netlify.com → Deploys → Drag & Drop
cd "$(dirname "$0")" && mkdir -p out && rm -f out/kochfeld-netlify.zip
zip -qr out/kochfeld-netlify.zip index.html manifest.webmanifest sw.js _headers css js vendor icons fonts && echo out/kochfeld-netlify.zip
