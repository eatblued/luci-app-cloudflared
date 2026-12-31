#!/bin/sh
# Exercise only the monitor decision with fake time, procd and signals.
set -eu
cd "$(dirname "$0")/.."
RUN_DIR=$(mktemp -d)
trap 'rm -f "$RUN_DIR/recovery"; rmdir "$RUN_DIR"' EXIT
eval "$(sed -n '/^watch_tunnel() {/,/^}/p' root/usr/sbin/cloudflared-ctl)"
cat() {
 case "$1" in /proc/*/comm) echo cloudflared;; *) command cat "$@";; esac
}
sleep() { ticks=$((ticks+1)); [ "$ticks" -le "$until" ]; }
ready_count() { echo "$health"; }
uci_val() { echo 1; }
ip() { [ "$online" = 1 ] && echo 'default via 192.0.2.1'; }
ubus() { echo "$owner"; }
jsonfilter() { command cat; }
cut() { echo "$clock_secs"; }
kill() { test "$1:$2" = '-TERM:333'; stopped=1; }
run() { ticks=0; stopped=0; watch_tunnel 333; test "$stopped" = "$1"; }
health=0 online=1 until=5 owner=333 clock_secs=2000
run 0
until=7 health=1;run 0
health=unknown;run 0
health=0 online=0;run 0
online=1 owner=444;run 0
owner=333;run 1
clock_secs=2899;run 0
clock_secs=2900;run 1
echo 'Monitor checks passed'
