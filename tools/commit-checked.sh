#!/bin/sh
# Commit only if `npm run check` passes (exit status, not just output). Usage: sh tools/commit-checked.sh "message"
set -e
npm run check > /dev/null 2>&1 || { echo "npm run check FAILED — not committing"; npm run check 2>&1 | grep -E "error|✖|FAIL" | head -20; exit 1; }
git add -A
node tools/privacy/check-staged.cjs | head -1
git commit -q -m "$1"
git log --oneline | head -1
