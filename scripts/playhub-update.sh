#!/bin/bash
# This runs on Hostinger, not in GitHub Actions. It is saved there as ~/playhub-update.sh,
# and a cron job starts it every 5 minutes. This copy is here so it cannot get lost.
# Bring playhubplace.com to the newest build on the deploy branch. Folders that are not in the build stay.
cd "$HOME/domains/playhubplace.com/public_html" || exit 1
LOG="$HOME/playhub-update.log"
export GIT_TERMINAL_PROMPT=0
git fetch -q origin deploy || { echo "$(date -u +%FT%TZ) fetch failed" >> "$LOG"; exit 1; }
NEW=$(git rev-parse FETCH_HEAD)
[ "$NEW" = "$(git rev-parse HEAD)" ] && exit 0
for f in index.html .htaccess ads.txt brain/index.html; do
  git cat-file -e "$NEW:$f" 2>/dev/null || { echo "$(date -u +%FT%TZ) $f is missing in $NEW" >> "$LOG"; exit 1; }
done
git reset -q --hard "$NEW" && echo "$(date -u +%FT%TZ) now at $NEW" >> "$LOG"
