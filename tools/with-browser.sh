#!/bin/sh
# Run a browser-test command in one of three browser slots (flock), waiting up to 30 minutes for a slot.
# usage: tools/with-browser.sh <command...>
end=$(( $(date +%s) + 1800 ))
while [ "$(date +%s)" -lt "$end" ]; do
  for i in 1 2 3; do
    flock -n -E 200 "/tmp/machi-browser-slot-$i" -c "$*"
    rc=$?
    if [ "$rc" -ne 200 ]; then exit "$rc"; fi
  done
  sleep 5
done
echo "with-browser: no free slot after 30 minutes" >&2; exit 124
