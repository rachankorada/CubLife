#!/bin/sh
# Builds _site/ for Netlify: the whole website under /cublife/ (all links are relative).
# Copies everything in the repo except the files listed below, so new folders publish automatically.
set -e
rm -rf _site
mkdir -p _site/cublife
for f in * .[!.]*; do
  case "$f" in
    _site|.git|.github|.claude|.gitignore|netlify.toml|README.md|tools|screenshots|CubLife-website|CubLife-website.zip|node_modules|'*'|'.[!.]*') continue ;;
  esac
  cp -R "$f" _site/cublife/
done
cat > _site/_redirects <<'R'
/           /cublife/  301
/cublife    /cublife/  301
/index.html /cublife/  301
/*          /cublife/  302
R
echo "Built _site/cublife:"; ls _site/cublife
