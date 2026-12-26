#!/bin/sh
# Fabrique « Mode flou.app » dans ce dossier. Il faut seulement les outils d'Apple : xcode-select --install
set -e
cd "$(dirname "$0")"
A="Mode flou.app/Contents"; mkdir -p "$A/MacOS" "$A/Resources"
swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos14.0" Sources/*.swift -o "$A/MacOS/mode-flou"
cp Ressources/* extension/motifs.js "$A/Resources/"; cp Info.plist "$A/Info.plist"
codesign --force --sign - "Mode flou.app"
echo "Prêt : $PWD/Mode flou.app"
