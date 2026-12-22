#!/usr/bin/env bash
# Every check of the project, the same on your computer and on Cloudflare. Needs uv and Node.js.
#   scripts/check.sh            everything
#   scripts/check.sh python     only the server
#   scripts/check.sh interface  only the web interface
set -euo pipefail
cd "$(dirname "$0")/.."

check_python() {
  uv venv --quiet --allow-existing --python 3.11 .venv-check
  uv pip install --quiet --python .venv-check -e ".[dev]"
  uv run --no-project --python .venv-check ruff format --check .
  uv run --no-project --python .venv-check ruff check .
  uv run --no-project --python .venv-check mypy
  uv run --no-project --python .venv-check pytest
}

check_interface() {
  cd frontend
  npm ci --no-audit --no-fund
  npx tsc --noEmit
  npm run lint
  npm test
  npm run build
  # The built interface is part of the package, so it must match its source.
  if [ -n "$(git status --porcelain -- ../src/fxwright/web/static)" ]; then
    echo "The built interface is out of date. Run 'npm run build' and commit the result." >&2
    exit 1
  fi
}

case "${1:-all}" in
  python) check_python ;;
  interface) check_interface ;;
  all) check_interface && cd .. && check_python ;;
  *) echo "Unknown part: $1" >&2 && exit 2 ;;
esac
