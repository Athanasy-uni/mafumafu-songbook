#!/bin/zsh
set -eu
cd "${0:A:h}/.."
exec "./Songbook.app/Contents/MacOS/Songbook" --repair-index
