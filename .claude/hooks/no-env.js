// Claude Code PreToolUse hook for Bash: refuses shell commands that name a secrets file (`cat .env`, `grep x .env.local`,
// `cat .dev.vars`, which Wrangler reads for `wrangler dev`)
// or search recursively in a way that reads ignored files (`grep -r x .`, `rg -uu x`, `git grep --no-index x`).
// `Read(./.env)` in settings.json covers Claude's file tools, Grep included, not the shell. .env.example stays allowed.
// shortcut: a pattern check, so a command can still reach .env indirectly (`find . -exec cat {} +`, a script the agent
// writes); limited credentials (guide, principle 7, layer 1) are what hold. Self-test: `node .claude/hooks/no-env.js --self-test`.

/**
 * Whether a shell command names a secrets file (.env*, .dev.vars) other than .env.example.
 * @param {string} cmd the command
 * @returns {boolean}
 */
const namesEnv = cmd => /(^|[\s'"=/<>|;&(])(\.env(?![\w-])(?!\.example\b)|\.dev\.vars(?![\w-])(?!\.example\b))/.test(cmd || '');

/**
 * Whether a shell command runs a recursive search that reads gitignored files, and so `.env`. `rg` and `git grep`
 * skip ignored files by default, so they stay allowed unless told to include them.
 * @param {string} cmd the command
 * @returns {boolean}
 */
const searchesIgnored = cmd =>
  (cmd || '').split(/[|;&]+/).some(segment => {
    const words = segment.trim().split(/\s+/);
    const at = words.findIndex(w => /^[ef]?grep$|^rg$/.test(w));
    if (at < 0) return false;
    const opts = words.slice(at + 1);
    if (words[at - 1] === 'git') return opts.some(w => /^--(no-index|no-exclude-standard)$/.test(w));
    if (words[at] === 'rg') return opts.some(w => /^-[a-zA-Z]*u|^--no-ignore/.test(w));
    return opts.some(w => /^-[a-zA-Z]*[rR]|^--(recursive|dereference-recursive|directories=recurse)$/.test(w)) ||
      opts.join(' ').includes('-d recurse');
  });

if (process.argv[2] === '--self-test') {
  const assert = require('assert');
  for (const c of ['cat .env', 'grep KEY ./.env.local', 'source .env && x', 'less "$PWD/.env"', 'cp .env /tmp/x', 'cat .dev.vars', 'cat .dev.vars.staging', 'wc -c < .env']) assert(namesEnv(c), c);
  for (const c of ['cat .env.example', 'node tools/agent/env.js', 'ls .envrc-docs', 'echo my.environment', 'cat .dev.vars.example']) assert(!namesEnv(c), c);
  for (const c of ['grep -r DEV_VAULT_TOKEN .', 'grep -rn KEY src', 'grep -R KEY', 'egrep -ri key .', 'grep --recursive KEY .',
    'grep -d recurse KEY .', 'cd app && grep -rl KEY .', 'rg -uu KEY', 'rg --no-ignore KEY', 'git grep --no-index KEY'])
    assert(searchesIgnored(c), c);
  for (const c of ['grep KEY src/a.js', 'grep -n -i KEY README.md', 'rg KEY', 'rg --hidden -n KEY', 'git grep -n KEY',
    'ls -R src', 'git log --grep fix', 'npm run grep-docs'])
    assert(!searchesIgnored(c), c);
  console.log('self-test OK');
} else {
  let input = '';
  process.stdin.on('data', d => (input += d)).on('end', () => {
    const cmd = (JSON.parse(input || '{}').tool_input || {}).command;
    if (namesEnv(cmd)) {
      process.stderr.write('Blocked: this command names a secrets file. Agents never read .env or .dev.vars; ask the developer which key is involved, not its value.\n');
      process.exit(2);
    }
    if (searchesIgnored(cmd)) {
      process.stderr.write('Blocked: this search would read gitignored files, .env included. Use `rg` or `git grep` without flags that include ignored files, or the Grep tool.\n');
      process.exit(2);
    }
  });
}
