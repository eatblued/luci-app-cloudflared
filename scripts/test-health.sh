#!/bin/sh
# Exercise the actual listener selection with controlled transport and JSON output.
set -eu
cd "$(dirname "$0")/.."
eval "$(sed -n '/^ready_count() {/,/^}/p' root/usr/sbin/cloudflared-ctl)"
netstat() {
	printf 'tcp 0 0 127.0.0.1:20241 0.0.0.0:* LISTEN 32/other\n'
	printf 'tcp 0 0 %s 0.0.0.0:* LISTEN 42/cloudflared\n' "$bind"
}
curl() {
	for arg do url=$arg; done
	[ "$url" = "http://$expected/ready" ] || return 1
	printf '%s:%s' "$value" "$http_code"
}
jsonfilter() { printf '%s' "$2"; }
bind=127.0.0.1:20243 expected=127.0.0.1:20243 value=4 http_code=200
test "$(ready_count 42)" = 4
if ready_count 999; then exit 1; fi
bind=0.0.0.0:48231 expected=127.0.0.1:48231 value=2
test "$(ready_count 42)" = 2
bind=:::20243 expected='[::1]:20243' value=0 http_code=503
test "$(ready_count 42)" = 0
for http_code in 200 404 500; do
	if ready_count 42; then exit 1; fi
done
http_code=200
for value in '' null -1 1.5 01 abc; do
	if ready_count 42; then exit 1; fi
done
echo 'Readiness checks passed'
