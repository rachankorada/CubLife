#!/bin/sh
# Builds _site/ for Netlify: the whole website under /cublife/ (all links are relative).
set -e
rm -rf _site
mkdir -p _site/cublife
for f in index.html about.html chapter.html chapters.html leaderboard.html play.html site.css site.js cardgame content game; do
  cp -R "$f" _site/cublife/
done
cat > _site/_redirects <<'R'
/          /cublife/  301
/cublife   /cublife/  301
/index.html /cublife/ 301
/*         /cublife/  302
R
echo "Built _site/cublife"
