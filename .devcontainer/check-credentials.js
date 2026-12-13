// Runs each time the editor attaches to the container (devcontainer.json, postAttachCommand). Fails loudly when a
// credential from the developer's own machine, or an API key, is inside the container (docs/guides/working-with-agents.md,
// "Set up once"); when the container user can run anything as root or reach any host, so the firewall is off or can be
// turned off; or when a git hook is installed, since it would run on the developer's next commit, on the host too.
// Prints no credential, only which kind was found. Self-test: `node .devcontainer/check-credentials.js --self-test`.
const { spawnSync } = require('child_process');

/**
 * Runs a command without a shell and without printing anything.
 * @param {string} cmd the program
 * @param {string[]} args its arguments
 * @returns {{status: number|null, stdout: string}} exit status (null when the program is missing) and output
 */
function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  return { status: r.error ? null : r.status, stdout: r.stdout || '' };
}

/**
 * Lists what is wrong with the credentials reachable in this container.
 * @param {NodeJS.ProcessEnv} env the environment
 * @param {typeof run} exec runs a command
 * @returns {string[]} one line per problem; empty when all is well
 */
function problems(env, exec) {
  const out = [];
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) {
    if (env[k]) out.push(`${k} is set: Claude Code would use it instead of your subscription, at API rates. Remove it from the container.`);
  }
  const gitConfig = exec('git', ['config', '--get-regexp', '^(credential\\..*helper|core\\.hookspath)$']).stdout.split('\n');
  // shortcut: recognises VS Code's forwarded helper by "vscode" in its command; another editor's helper isn't caught
  if (gitConfig.some(l => /^credential\./i.test(l) && /vscode/i.test(l))) {
    out.push("git uses the editor's forwarded credential helper, so your own login is reachable: turn off sharing git credentials with containers in the editor, then rebuild.");
  }
  if (env.SSH_AUTH_SOCK && exec('ssh-add', ['-l']).status === 0) {
    out.push("Your SSH agent is forwarded into the container: turn off SSH agent forwarding in the editor, or don't run an agent on the host while you use this container.");
  }
  const gh = exec('gh', ['auth', 'token']);
  if (gh.status === 0 && !gh.stdout.trim().startsWith('github_pat_')) {
    out.push("gh is logged in with a token that isn't fine-grained: log in with the agent's token only (docs/guides/working-with-agents.md).");
  }
  if (exec('sudo', ['-n', 'true']).status === 0) {
    out.push('The container user can run any command as root, so the agent could turn the firewall off: rebuild the container from .devcontainer/Dockerfile.');
  }
  if (exec('curl', ['-s', '--max-time', '5', '-o', '/dev/null', 'https://example.com']).status === 0) {
    out.push("The container can reach any host: the firewall isn't running. Rebuild, and read the postStartCommand output.");
  }
  const hooks = exec('ls', ['-A', '.git/hooks']).stdout.split('\n').filter(h => h && !h.endsWith('.sample'));
  if (hooks.length || gitConfig.some(l => /^core\.hookspath/i.test(l))) {
    out.push(`Git hooks are installed (${hooks.join(', ') || 'core.hooksPath'}): they run on every commit, on your own machine too. Check who added them before your next commit.`);
  }
  return out;
}

if (process.argv[2] === '--self-test') {
  const assert = require('assert');
  const fake = (results) => (cmd) => results[cmd] || { status: cmd === 'curl' ? 7 : 1, stdout: cmd === 'ls' ? 'pre-commit.sample\n' : '' };
  const clean = fake({ gh: { status: 0, stdout: 'github_pat_abc\n' } });
  assert.deepStrictEqual(problems({}, clean), [], 'clean container');
  assert.deepStrictEqual(problems({}, fake({})), [], 'gh not logged in is fine');
  assert.match(problems({ ANTHROPIC_API_KEY: 'k' }, clean)[0], /API rates/);
  assert.match(problems({ ANTHROPIC_AUTH_TOKEN: 't' }, clean)[0], /ANTHROPIC_AUTH_TOKEN/);
  assert.match(problems({}, fake({ gh: { status: 0, stdout: 'github_pat_x' }, git: { status: 0, stdout: 'credential.helper !f() { /home/vscode/.vscode-server/bin/x/node /tmp/vscode-remote-containers-1.js git-credential-helper $*; }; f\n' } }))[0], /credential helper/);
  assert.match(problems({ SSH_AUTH_SOCK: '/tmp/s' }, fake({ gh: { status: 0, stdout: 'github_pat_x' }, 'ssh-add': { status: 0, stdout: '256 SHA256:x key (ED25519)' } }))[0], /SSH agent/);
  assert.deepStrictEqual(problems({ SSH_AUTH_SOCK: '/tmp/s' }, clean), [], 'an agent with no keys is fine');
  assert.match(problems({}, fake({ gh: { status: 0, stdout: 'gho_admin' } }))[0], /fine-grained/);
  for (const p of problems({}, fake({ gh: { status: 0, stdout: 'gho_secretvalue' } }))) assert(!p.includes('gho_secretvalue'), 'never prints the token');
  const gh = { status: 0, stdout: 'github_pat_x' };
  assert.match(problems({}, fake({ gh, sudo: { status: 0, stdout: '' } }))[0], /as root/);
  assert.match(problems({}, fake({ gh, curl: { status: 0, stdout: '' } }))[0], /any host/);
  assert.match(problems({}, fake({ gh, ls: { status: 0, stdout: 'pre-commit.sample\npost-checkout\n' } }))[0], /post-checkout/);
  assert.match(problems({}, fake({ gh, git: { status: 0, stdout: 'core.hookspath /tmp/h\n' } }))[0], /core\.hooksPath/);
  assert.deepStrictEqual(problems({}, fake({ gh, git: { status: 0, stdout: 'credential.helper store\n' } })), [], 'a non-editor helper is not flagged');
  console.log('self-test OK');
} else {
  const found = problems(process.env, run);
  if (found.length) {
    console.error(`Container check failed (docs/guides/working-with-agents.md, "Set up once"):\n- ${found.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Container check OK: no host login, SSH key or API key; sudo limited; outbound traffic filtered; no git hooks.');
}
