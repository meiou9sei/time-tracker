#!/bin/sh
# Personal Mac: after unzipping the new code over the project folder, run
#   npm run release -- "what changed"
# It installs any new packages, commits, pushes to GitHub, and publishes the site.
set -e
msg="${1:-Update}"
npm install --no-audit --no-fund
git add -A
git commit -m "$msg" || echo "(nothing new to commit)"
git push
npm run ship
echo "Published. The site updates in about a minute: https://meiou9sei.github.io/time-tracker/"
