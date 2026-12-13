# The agent's container: the base image, the firewall's tools, and sudo limited to the startup script, so the agent
# can't turn the firewall off (docs/guides/harness.md, "The devcontainer"). The script and the allowlist are copied in
# at build time, root-owned: an edit in the repository takes effect only when the developer rebuilds.
FROM mcr.microsoft.com/devcontainers/base:ubuntu

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends iptables ipset iproute2 dnsutils aggregate jq curl \
  && rm -rf /var/lib/apt/lists/*

COPY init-container.sh allowed-domains.txt /usr/local/share/agent-container/

# The base image lets vscode run anything as root; replace that with the startup script only. The volume folders are
# created here so the volumes in devcontainer.json (node_modules included) start owned by vscode. Line endings are stripped in case the
# repository was checked out on Windows.
RUN sed -i 's/\r$//' /usr/local/share/agent-container/* \
  && chmod 755 /usr/local/share/agent-container/init-container.sh \
  && echo 'vscode ALL=(root) NOPASSWD: /usr/local/share/agent-container/init-container.sh' > /etc/sudoers.d/vscode \
  && chmod 0440 /etc/sudoers.d/vscode \
  && mkdir -p /home/vscode/.claude /home/vscode/.config/gh /workspace/node_modules \
  && chown -R vscode:vscode /home/vscode/.claude /home/vscode/.config /workspace
