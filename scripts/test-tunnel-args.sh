#!/bin/sh
# Exercise command construction without starting a tunnel or touching UCI.
set -eu
cd "$(dirname "$0")/.."
. ./root/etc/init.d/cloudflared
PROG=/bin/sh
TOKEN_FILE=Makefile
setup_cron() { :; }
supports_token_file() { return 0; }
mkdir() { :; }
chmod() { :; }
logger() { :; }
procd_open_instance() { :; }
procd_close_instance() { :; }
procd_set_param() {
	if [ "$1" = respawn ]; then policy="$*"; fi
	if [ "$1" = command ]; then shift; actual="$*"; fi
}
uci_val() {
	case "$2" in
		enabled) echo 1 ;;
		mode) echo "$mode" ;;
		tune_rmem) echo "${tune:-$3}" ;;
		metrics_addr) echo 127.0.0.1:54321 ;;
		config_file) echo README.md ;;
		edge_ip_version) echo "${edge:-$3}" ;;
		ha_connections) echo "${count:-$3}" ;;
		*) echo "$3" ;;
	esac
}
sysctl() {
	case "$1" in
		-n) echo "$ceiling" ;;
		-w) written=$2 ;;
	esac
}
mode=token
ceiling=212992
written=''
start_service
test "$written" = net.core.rmem_max=2500000
written=''
ceiling=8388608
start_service
test -z "$written"
ceiling=212992
tune=0
start_service
test -z "$written"
test "$policy" = "respawn 3600 30 0"
test "$actual" = '/usr/sbin/cloudflared-ctl run-logged tunnel --no-autoupdate --edge-ip-version auto --ha-connections 4 --loglevel info run --token-file Makefile'
count=2
for edge in 4 6; do
	mode=config
	start_service
	test "$actual" = "/usr/sbin/cloudflared-ctl run-logged tunnel --no-autoupdate --edge-ip-version $edge --ha-connections 2 --loglevel info --config README.md run"
	mode=token
	start_service
	test "$actual" = "/usr/sbin/cloudflared-ctl run-logged tunnel --no-autoupdate --edge-ip-version $edge --ha-connections 2 --loglevel info run --token-file Makefile"
done
for count in 0 01 -1 abc 1.5; do
	if start_service; then exit 1; fi
done
count=4
edge=5
if start_service; then exit 1; fi
echo 'Tunnel argument checks passed'
