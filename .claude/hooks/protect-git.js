// Claude Code PreToolUse hook for Bash: refuses shell commands that touch git's own configuration and hooks
// (`.git/hooks`, `.git/config`, `git config` writes, `git remote add`), and deleting a remote branch. A hook planted there runs on the developer's
// next commit, on the host too when the repository is mounted into a container, outside every sandbox; a changed
// remote sends the code elsewhere; deleting a PR's head branch closes the PR. `Edit(./.git/**)` in settings.json covers Claude's file tools, not the shell.
// shortcut: a pattern check, so a script the agent writes can still reach .git; check-credentials.js reports installed
// hooks on each attach. Self-test: `node .claude/hooks/protect-git.js --self-test`.

const READS = /^(--get|--get-all|--get-regexp|--get-urlmatch|--list|-l|get|list)$/;

/**
 * Why a shell command is refused, or null when it may run.
 * @param {string} cmd the command
 * @returns {string|null}
 */
function refusal(cmd) {
  if (/(^|[\s'"=/<>|;&(])\.git\/(hooks|config|info)\b/.test(cmd || '')) return "it names git's hooks or configuration in .git";
  for (const segment of (cmd || '').split(/[|;&]+/)) {
    const words = segment.trim().split(/\s+/);
    const at = words.indexOf('git');
    if (at < 0) continue;
    let i = at + 1;
    while (i < words.length && words[i].startsWith('-')) i += /^-[Cc]$/.test(words[i]) ? 2 : 1;
    const [sub, ...args] = words.slice(i);
    if (sub === 'config' && !args.some(a => READS.test(a))) return 'it changes git configuration';
    if (sub === 'remote' && /^(add|set-url|rename|rm|remove|set-head|set-branches)$/.test(args[0] || '')) return 'it changes where the code is pushed';
    if (sub === 'push' && args.some(a => /^(--delete|-d)$/.test(a) || /^\+?:./.test(a))) return 'it deletes a remote branch, which closes its PR if the PR is open';
  }
  return null;
}

if (process.argv[2] === '--self-test') {
  const assert = require('assert');
  for (const c of ['echo x > .git/hooks/pre-commit', 'cp evil .git/hooks/post-checkout', 'chmod +x ./.git/hooks/pre-push',
    'cat .git/config', 'sed -i s/a/b/ .git/config', 'echo x >> .git/info/attributes', 'git config core.hooksPath /tmp/h',
    'git config --global core.fsmonitor "sh x"', 'git -C . config alias.co "!sh x"', 'git config set user.name x',
    'git remote add exfil https://x', 'git remote set-url origin https://x', 'cd a && git config --local x.y z',
    'git push origin --delete feature/1-x', 'git -C /repo push origin --delete feature/1-x', 'git push -d origin x',
    'git push origin :feature/1-x', 'rtk git push -q origin --delete x', 'cd r && git push origin --delete x'])
    assert(refusal(c), c);
  for (const c of ['git status', 'git commit -m "fix .gitignore"', 'git config --get user.email', 'git config -l',
    'git config list', 'git -C sub config --get-regexp remote', 'git remote -v', 'git remote show origin', 'cat .gitignore',
    'ls .github/workflows', 'git log --stat', 'git push origin feature/1-x', 'git push -q -u origin feature/1-x',
    'git push origin HEAD:refs/heads/feature/1-x', 'git push --dry-run origin main', 'git branch -D feature/1-x'])
    assert(!refusal(c), c);
  console.log('self-test OK');
} else {
  let input = '';
  process.stdin.on('data', d => (input += d)).on('end', () => {
    const why = refusal((JSON.parse(input || '{}').tool_input || {}).command);
    if (why) {
      process.stderr.write(`Blocked: ${why}. Git hooks, git configuration, remotes and remote branches are changed by the developer, not the agent (GitHub deletes a merged PR's branch): say what you need and why.\n`);
      process.exit(2);
    }
  });
}
