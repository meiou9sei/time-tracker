#!/bin/sh
# Personal Mac: after unzipping the new code over the project folder, run
#   npm run release                       (uses the commit message that came in the zip, from CHANGELOG.md)
#   npm run release -- "my own message"   (overrides it)
# It installs any new packages, commits, pushes to GitHub, and publishes the site.
set -e
npm install --no-audit --no-fund
git add -A
if [ -n "$1" ]; then
  git commit -m "$1"
elif [ -f .commit-msg ]; then
  git commit -F .commit-msg
else
  git commit -m "Update"
fi || echo "(nothing new to commit)"
rm -f .commit-msg
git push -u origin HEAD      # -u so a freshly (re)connected folder works too
npm run ship
echo "Published. The site updates in about a minute: https://meiou9sei.github.io/time-tracker/"
