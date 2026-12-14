#!/usr/bin/env bash
# Installs the project's own Node and Python in .runtime/ (inside this repository),
# then its npm dependencies. Your own Node and Python are never used or changed.
# Versions: runtime.json. Remove everything with: rm -rf .runtime node_modules
#
#   ./install.sh            first install, and again after every update (git pull)
#
# It leaves .runtime/ exactly as this version of the repository asks: other
# Node and Python versions are removed, npm and Python packages no longer
# listed are removed, and the MCPs already set up (e.g. audio-analysis) are set
# up again, so their packages and models follow the repository too.
#
# Then each MCP's own setup, if its README has one (e.g. audio-analysis):
#   .runtime/node/bin/node mcps/<mcp>/server.ts install
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
RT="$ROOT/.runtime"
NODE_VERSION="$(sed -n 's/.*"node": *"\([^"]*\)".*/\1/p' "$ROOT/runtime.json")"
PYTHON_VERSION="$(sed -n 's/.*"python": *"\([^"]*\)".*/\1/p' "$ROOT/runtime.json")"

[ "$(uname -s)" = Darwin ] || { echo "macOS only for now (see README: To do)."; exit 1; }
case "$(uname -m)" in
  arm64) NODE_ARCH=arm64; UV_ARCH=aarch64 ;;
  x86_64) NODE_ARCH=x64; UV_ARCH=x86_64 ;;
  *) echo "Unsupported CPU: $(uname -m)"; exit 1 ;;
esac

echo "Installs into $RT (nothing outside this folder):"
echo "  - Node.js $NODE_VERSION    (from nodejs.org, checksum verified)"
echo "  - uv + Python $PYTHON_VERSION (from GitHub astral-sh/uv, checksum verified)"
echo "  - npm dependencies with that Node"
echo

mkdir -p "$RT/bin" "$RT/downloads"
fetch() { curl -fsSL --retry 3 -o "$2" "$1"; }
sha_ok() { [ "$(shasum -a 256 "$1" | cut -d' ' -f1)" = "$2" ]; }

# Node
if [ "$("$RT/node/bin/node" -v 2>/dev/null)" != "v$NODE_VERSION" ]; then
  name="node-v$NODE_VERSION-darwin-$NODE_ARCH"
  echo "→ Node.js $NODE_VERSION"
  fetch "https://nodejs.org/dist/v$NODE_VERSION/$name.tar.gz" "$RT/downloads/$name.tar.gz"
  fetch "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" "$RT/downloads/node-SHASUMS256.txt"
  sum="$(grep " $name.tar.gz\$" "$RT/downloads/node-SHASUMS256.txt" | cut -d' ' -f1)"
  sha_ok "$RT/downloads/$name.tar.gz" "$sum" || { echo "✗ Node download checksum mismatch"; exit 1; }
  rm -rf "$RT/node" && mkdir -p "$RT/node"
  tar -xzf "$RT/downloads/$name.tar.gz" -C "$RT/node" --strip-components 1
fi
echo "✓ Node.js $("$RT/node/bin/node" -v)"

# uv, then Python through it (kept in .runtime/python), then one venv for the project
if [ ! -x "$RT/bin/uv" ]; then
  name="uv-$UV_ARCH-apple-darwin"
  echo "→ uv"
  fetch "https://github.com/astral-sh/uv/releases/latest/download/$name.tar.gz" "$RT/downloads/$name.tar.gz"
  fetch "https://github.com/astral-sh/uv/releases/latest/download/$name.tar.gz.sha256" "$RT/downloads/$name.sha256"
  sha_ok "$RT/downloads/$name.tar.gz" "$(cut -d' ' -f1 "$RT/downloads/$name.sha256")" || { echo "✗ uv download checksum mismatch"; exit 1; }
  tar -xzf "$RT/downloads/$name.tar.gz" -C "$RT/bin" --strip-components 1
fi
export UV_PYTHON_INSTALL_DIR="$RT/python" UV_CACHE_DIR="$RT/cache/uv" UV_PYTHON_PREFERENCE=only-managed
"$RT/bin/uv" python install "$PYTHON_VERSION" --quiet
if ! "$RT/venv/bin/python" -c "import sys; assert sys.version.startswith('$PYTHON_VERSION')" 2>/dev/null; then
  "$RT/bin/uv" venv --quiet --python "$PYTHON_VERSION" "$RT/venv"
fi
# Python versions the repository no longer asks for.
for d in "$RT/python"/cpython-*; do
  [ -e "$d" ] || continue
  case "$(basename "$d")" in cpython-"$PYTHON_VERSION".*) ;; *) echo "  removing old $(basename "$d")"; rm -rf "$d" ;; esac
done
echo "✓ Python $("$RT/venv/bin/python" -c 'import platform; print(platform.python_version())')"

# npm dependencies, with the project's Node
# npm install also removes packages the lockfile no longer lists.
PATH="$RT/node/bin:$PATH" npm install --prefix "$ROOT" --silent
echo "✓ npm dependencies"

# MCPs set up before: set them up again with this version (packages synced, models pinned).
for f in "$RT/requirements"/*.txt; do
  [ -e "$f" ] || continue
  mcp="$(basename "$f" .txt)"
  if [ -f "$ROOT/mcps/$mcp/server.ts" ]; then
    echo "→ updating $mcp"
    "$RT/node/bin/node" "$ROOT/mcps/$mcp/server.ts" install >/dev/null && echo "✓ $mcp" || echo "✗ $mcp: run \"$RT/node/bin/node\" mcps/$mcp/server.ts install to see why"
  else
    rm -f "$f" # that MCP left the repository
  fi
done
# Packages of an MCP that left the repository: resync the venv to the MCPs still listed.
if ls "$RT/requirements"/*.txt >/dev/null 2>&1; then
  cat "$RT/requirements"/*.txt | sort -u > "$RT/requirements.all.txt"
  "$RT/bin/uv" pip compile -q --python "$RT/venv/bin/python" "$RT/requirements.all.txt" -o "$RT/requirements.lock.txt"
  "$RT/bin/uv" pip sync -q --python "$RT/venv/bin/python" "$RT/requirements.lock.txt"
fi
rm -rf "$RT/downloads"

echo
echo "Done. Register each MCP you want with this Node, e.g. in Claude Code:"
echo "  claude mcp add drummer -s user -- \"$RT/node/bin/node\" \"$ROOT/mcps/drummer/server.ts\""
echo "MCPs with their own setup (see their README): \"$RT/node/bin/node\" mcps/<mcp>/server.ts install"
