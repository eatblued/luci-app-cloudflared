#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
eval "$(sed -n '/^cmd_runtime_log() {/,/^}/p' root/usr/sbin/cloudflared-ctl)"
logread() {
	awk 'BEGIN {
		p="Tue Dec 29 15:42:03 2026 daemon.err "
		for(i=0;i<205;i++) print p "cloudflared[5]: INF event-" i
		print p "dnsmasq[4]: cloudflared[1]: irrelevant"
		print p "cloudflared[2]: Token=PRIVATE"
		print p "cloudflared[2]: Authorization: Bearer PRIVATE"
		print p "cloudflared[2]: https://host/?id=PRIVATE"
		print p "procd: Instance cloudflared::instance1 is in a crash loop"
	}'
}
out=$(cmd_runtime_log)
test "$(printf '%s\n' "$out" | wc -l)" -eq 200
case "$out" in *PRIVATE*|*irrelevant*) exit 1;; esac
case "$out" in *event-204*'crash loop'*) ;; *) exit 1;; esac
echo 'Runtime log checks passed'
