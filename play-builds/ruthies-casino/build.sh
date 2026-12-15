#!/bin/bash
# Builds the playable browser version of Ruthie's Casino into
# public/play/ruthies-casino/ using pygbag (pygame in WebAssembly).
#
#   bash play-builds/ruthies-casino/build.sh [path to RuthiesCasino checkout]
#
# Needs: python3 with numpy and pygame (to pre-make the sound effects),
# and pygbag (pip install pygbag; a venv is fine: set PYGBAG=/path/to/pygbag).
# Doris's pictures come from the game's own cache, so run the game once first.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
SITE="$(cd "$HERE/../.." && pwd)"
GAME="${1:-$HOME/RuthiesCasino}"
PYGBAG="${PYGBAG:-pygbag}"
WORK="$(mktemp -d)"
APP="$WORK/RuthiesCasino"
mkdir -p "$APP/build/web" "$APP/doris" "$WORK/ipv4"

# The game itself, exactly as committed.
git -C "$GAME" archive HEAD casino assets | tar -x -C "$APP"
cp "$HERE/main.py" "$APP/main.py"
# Her pictures' file names carry the game's ART_VERSION, so read it from the game.
VER="$(sed -n 's/^ART_VERSION = \([0-9]*\).*/\1/p' "$GAME/casino/doris.py")"
cp ~/.ruthies_casino/cache/doris${VER}_visor_270_* "$APP/doris/"
python3 "$HERE/make_sfx.py" "$APP" "$APP/sfx"

# Some networks hang on the CDN's IPv6 address; pygbag only needs IPv4.
cp "$HERE/ipv4_sitecustomize.py" "$WORK/ipv4/sitecustomize.py"
(cd "$WORK" && PYTHONPATH="$WORK/ipv4" "$PYGBAG" --build --title "Ruthie's Casino" RuthiesCasino)

# Fit the page to the casino's 16:10 screen and the site's colours.
WEB="$APP/build/web"
sed -i \
  -e 's/fb_ar   :  1.77,/fb_ar   :  1.6,/' \
  -e 's/fb_width : "1280",/fb_width : "1600",/' \
  -e 's/fb_height : "720"/fb_height : "1000"/' \
  -e 's/body.style.background = "#7f7f7f"/body.style.background = "#1a110c"/' \
  -e 's/background-color:powderblue;/background-color:#1a110c;/' \
  -e 's/            background: green;/            background: #c9a227; font-size: 22px; border-radius: 10px;/' \
  -e 's/            color: blue;/            color: #2a1a12;/' \
  -e "s/Loading, please wait .../Opening Ruthie's Casino .../" \
  -e "s/msg  = \"Ready to start ! Please click\/touch page\"/msg  = \"Touch here to walk in\"/" \
  "$WEB/index.html"

OUT="$SITE/public/play/ruthies-casino"
rm -rf "$OUT" && mkdir -p "$OUT"
cp "$WEB/index.html" "$WEB/favicon.png" "$WEB/ruthiescasino.tar.gz" "$OUT/"
rm -rf "$WORK"
echo "Built into $OUT"
