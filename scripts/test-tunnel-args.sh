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
	if [ "$1" = command ]; then shift; actual="$*"; fi
}
uci_val() {
	case "$2" in
		enabled) echo 1 ;;
		mode) echo "$mode" ;;
		tune_rmem) echo 0 ;;
		config_file) echo README.md ;;
		edge_ip_version) echo "${edge:-$3}" ;;
		ha_connections) echo "${count:-$3}" ;;
		extra_args) echo "${extra:-}" ;;
		*) echo "$3" ;;
	esac
}
mode=token
start_service
test "$actual" = '/bin/sh tunnel --no-autoupdate --edge-ip-version auto --ha-connections 4 --loglevel info run --token-file Makefile'
extra='--retries 3'
count=2
for edge in 4 6; do
	mode=config
	start_service
	test "$actual" = "/bin/sh tunnel --no-autoupdate --edge-ip-version $edge --ha-connections 2 --loglevel info --config README.md --retries 3 run"
	mode=token
	start_service
	test "$actual" = "/bin/sh tunnel --no-autoupdate --edge-ip-version $edge --ha-connections 2 --loglevel info --retries 3 run --token-file Makefile"
done
for count in 0 01 -1 abc 1.5; do
	if start_service; then exit 1; fi
done
count=4
edge=5
if start_service; then exit 1; fi
echo 'Tunnel argument checks passed'
