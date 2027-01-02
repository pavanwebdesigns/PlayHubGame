#!/usr/bin/env bash
# Copy the built PlayHub Brain games into out/brain, and make their home page the start page of the site.
# The home page of the free games is /free-games/.
# The games live in PlayHubBrain. Its "Live build" workflow puts the built files on live-build.
# Any problem stops the publish: the site that is already live then stays as it is.
set -euo pipefail

REMOTE="${BRAIN_REMOTE:-git@github.com:pavanwebdesigns/PlayHubBrain.git}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

if [ -z "${BRAIN_DEPLOY_KEY:-}" ]; then
  echo "The secret BRAIN_DEPLOY_KEY is missing, so the brain games cannot be added."
  exit 1
fi
if [ -e out/brain ]; then
  echo "out/brain exists already. This site must not have its own /brain/ page."
  exit 1
fi

(umask 077 && printf '%s\n' "$BRAIN_DEPLOY_KEY" > "$WORK/key")
# GitHub publishes its host keys here, so the connection cannot go to another server.
curl -fsS --retry 3 --max-time 20 -H "Authorization: Bearer ${GITHUB_TOKEN:?GITHUB_TOKEN is missing}" https://api.github.com/meta \
  | jq -er '.ssh_keys[] | "github.com " + .' > "$WORK/known_hosts"
export GIT_SSH_COMMAND="ssh -i $WORK/key -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$WORK/known_hosts"

git clone --quiet --depth 1 --branch live-build "$REMOTE" "$WORK/brain"
echo "Brain games: $(git -C "$WORK/brain" log -1 --format='%s')"
rm -rf "$WORK/brain/.git"

for file in index.html .htaccess 404.html privacy/index.html games/index.html; do
  if [ ! -f "$WORK/brain/$file" ]; then
    echo "$file is missing from live-build."
    exit 1
  fi
done
if ! grep -q '<link rel="canonical" href="https://playhubplace.com/" />' "$WORK/brain/index.html"; then
  echo "The brain home page does not say that it is the start page."
  exit 1
fi
if [ ! -f out/free-games/index.html ]; then
  echo "out/free-games/index.html is missing, so the free games would have no home page."
  exit 1
fi
if ! grep -q '/brain/assets/' "$WORK/brain/index.html"; then
  echo "The brain games were not built for /brain/."
  exit 1
fi

mkdir out/brain
cp -a "$WORK/brain/." out/brain/
cp out/brain/index.html out/index.html
# The search engines find the brain pages through the same index as the others.
sed -i 's#</sitemapindex>#  <sitemap><loc>https://playhubplace.com/brain/sitemap.xml</loc></sitemap>\n</sitemapindex>#' out/sitemap.xml
grep -q 'brain/sitemap.xml' out/sitemap.xml
test -f out/brain/sitemap.xml
echo "Added $(find out/brain -type f | wc -l | tr -d ' ') files to out/brain."
