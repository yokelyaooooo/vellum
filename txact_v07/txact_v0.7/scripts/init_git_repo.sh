#!/usr/bin/env bash
set -euo pipefail

if [ -d ".git" ]; then
  echo "Git repository already initialized."
else
  git init -b main
  echo "Initialized empty git repository on branch 'main'."
fi

git add .
git status -s
echo ""
echo "Next steps (run manually with your own GitHub credentials):"
echo "  git commit -m \"feat: initial TxAct v0.2 release\""
echo "  git remote add origin https://github.com/<your-username>/txact.git"
echo "  git push -u origin main"
