#!/bin/bash
# Runs as root each time the container starts (devcontainer.json, postStartCommand): a default-deny firewall for
# outbound traffic that allows GitHub and the hosts in allowed-domains.txt, nothing else. Based on Anthropic's
# reference container (github.com/anthropics/claude-code, .devcontainer/init-firewall.sh). The container user may run
# this script with sudo and nothing else, so the agent can't turn the firewall off. Its last step proves it:
# example.com must be unreachable, GitHub and the Claude API reachable, or the container fails to start.
# shortcut: hosts are resolved to IP addresses once, at start; a host whose addresses change is unreachable until the
# container restarts. Move to a filtering proxy if that happens often.
set -euo pipefail
IFS=$'\n\t'
# Fail closed: if any step below fails, block all outbound traffic instead of leaving it open
trap 'rc=$?; if [ $rc -ne 0 ]; then iptables -P OUTPUT DROP; ip6tables -P OUTPUT DROP; echo "Firewall setup failed: outbound traffic blocked" >&2; fi; exit $rc' EXIT
DOMAINS=/usr/local/share/agent-container/allowed-domains.txt

# Keep Docker's internal DNS, flush everything else
docker_dns=$(iptables-save -t nat | grep "127\.0\.0\.11" || true)
iptables -F
iptables -X
iptables -t nat -F
iptables -t nat -X
iptables -t mangle -F
iptables -t mangle -X
# A re-run starts from scratch: a failed earlier run left the policies on DROP
iptables -P INPUT ACCEPT
iptables -P OUTPUT ACCEPT
ipset destroy allowed-hosts 2>/dev/null || true
if [ -n "$docker_dns" ]; then
  iptables -t nat -N DOCKER_OUTPUT 2>/dev/null || true
  iptables -t nat -N DOCKER_POSTROUTING 2>/dev/null || true
  echo "$docker_dns" | xargs -L 1 iptables -t nat
fi

# DNS and localhost
iptables -A OUTPUT -p udp --dport 53 -j ACCEPT
iptables -A INPUT -p udp --sport 53 -j ACCEPT
iptables -A INPUT -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

ipset create allowed-hosts hash:net

# GitHub: web, API and git ranges
meta=$(curl -fsS --max-time 20 https://api.github.com/meta)
echo "$meta" | jq -e '.web and .api and .git' >/dev/null || { echo "GitHub meta response is missing ranges" >&2; exit 1; }
while read -r cidr; do
  [[ "$cidr" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$ ]] || { echo "Invalid GitHub range: $cidr" >&2; exit 1; }
  ipset add allowed-hosts "$cidr"
done < <(echo "$meta" | jq -r '(.web + .api + .git)[]' | grep -v ':' | aggregate -q)

# The allowlist
while read -r domain; do
  ips=$(dig +noall +answer A "$domain" | awk '$4 == "A" {print $5}')
  # A host that no longer resolves can't be reached anyway: warn and go on
  [ -n "$ips" ] || { echo "Skipping $domain (allowed-domains.txt): it does not resolve" >&2; continue; }
  while read -r ip; do
    [[ "$ip" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo "Invalid address for $domain: $ip" >&2; exit 1; }
    ipset add -exist allowed-hosts "$ip"
  done <<< "$ips"
done < <(grep -vE '^[[:space:]]*(#|$)' "$DOMAINS")

# The host's network, for the editor's connection to the container
host_ip=$(ip route | awk '/default/ {print $3; exit}')
[ -n "$host_ip" ] || { echo "Cannot find the host's address" >&2; exit 1; }
host_net="${host_ip%.*}.0/24"
iptables -A INPUT -s "$host_net" -j ACCEPT
iptables -A OUTPUT -d "$host_net" -j ACCEPT

# Default deny; allow replies and the allowed hosts; reject the rest so tools fail fast instead of hanging
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT DROP
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -m set --match-set allowed-hosts dst -j ACCEPT
iptables -A OUTPUT -j REJECT --reject-with icmp-admin-prohibited

# IPv6: nothing out but localhost
ip6tables -F
ip6tables -A INPUT -i lo -j ACCEPT
ip6tables -A OUTPUT -o lo -j ACCEPT
ip6tables -P INPUT DROP
ip6tables -P FORWARD DROP
ip6tables -P OUTPUT DROP

# Prove it
if curl -s --max-time 5 https://example.com >/dev/null; then
  echo "Firewall check failed: example.com is reachable" >&2
  exit 1
fi
for url in https://api.github.com/zen https://api.anthropic.com; do
  curl -s --max-time 10 -o /dev/null "$url" || { echo "Firewall check failed: $url is unreachable" >&2; exit 1; }
done
echo "Firewall OK: only GitHub and allowed-domains.txt are reachable."
