#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
eval "$(sed -n '/^write_runtime_log() {/,/^}/p; /^run_logged() {/,/^}/p; /^cmd_runtime_log() {/,/^}/p' root/usr/sbin/cloudflared-ctl | sed "s/= 0:1/= $(id -u):1/")"
# macOS awk lacks the BusyBox/GNU strftime extension. Stub only the clock there.
if ! awk 'BEGIN{print strftime("%Y")}' >/dev/null 2>&1; then
	awk() {
		if [ "$1" = -v ]; then
			command awk "$1" "$2" "$3" "$4" 'function strftime(fmt){return "2026-12-30 15:42:03"}'"$5"
		else command awk "$@"; fi
	}
fi
RUN_DIR=$(mktemp -d)
RUNTIME_LOG=$RUN_DIR/cloudflared.log
trap 'rm -f "$RUNTIME_LOG" "$RUNTIME_LOG.1" "$RUNTIME_LOG.2"; rmdir "$RUN_DIR"' EXIT
BIN=/bin/sh
(run_logged -c 'echo "2026-12-30T08:00:00Z INF first";echo "WRN second" >&2; sleep 2') &
proc=$!
sleep 1
grep -q 'INF first' "$RUNTIME_LOG"
grep -q 'WRN second' "$RUNTIME_LOG"
wait "$proc"
awk 'BEGIN {
 for(i=0;i<7500;i++) printf "INF event-%d %01400d\n",i,i
 print "WRN Token=PRIVATE"
 print "Authorization: Bearer PRIVATE"
 print "DBG https://host/?id=PRIVATE"
 print "ERR final"
}' | write_runtime_log
for f in "$RUNTIME_LOG" "$RUNTIME_LOG.1" "$RUNTIME_LOG.2";do
 test -s "$f";test "$(wc -c < "$f")" -le 2097152
 ls -l "$f"
done
out=$(cmd_runtime_log)
test "$(printf '%s\n' "$out" | wc -l)" -eq 200
case "$out" in *PRIVATE*) exit 1;; esac
case "$out" in *event-7499*'ERR final'*) ;; *) exit 1;; esac
printf 'INF newest\n' >"$RUNTIME_LOG"
out=$(cmd_runtime_log)
test "$(printf '%s\n' "$out" | wc -l)" -eq 200
test "$(printf '%s\n' "$out" | tail -1)" = 'INF newest'
echo 'Runtime log checks passed'
