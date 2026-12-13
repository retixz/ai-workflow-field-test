// Claude Code Stop hook: before the agent hands work back, runs the project's checks if files changed. When they fail,
// the agent gets the failure and keeps working; after two failed fixes in a row it stops and the developer is told
// (guide, principle 4: a check that runs, not a request in AGENTS.md). Spotify gates its agent's PRs the same way;
// Stripe hands a branch back to a person after two CI rounds. Nothing runs until COMMAND is filled in.
// Self-test: `node .claude/hooks/verify.js --self-test`.
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const COMMAND = 'npm test && npx tsc -p . --noEmit';
const MAX_FIXES = 2;

/**
 * What to do after the checks ran.
 * @param {number} failedBefore failed runs earlier in this stop sequence
 * @param {boolean} passed whether the checks passed now
 * @returns {'pass'|'retry'|'handback'}
 */
const decide = (failedBefore, passed) => (passed ? 'pass' : failedBefore < MAX_FIXES ? 'retry' : 'handback');

/**
 * The last lines of a command's output, enough to see the failure without filling the agent's context.
 * @param {string} text the output
 * @param {number} lines how many lines to keep
 * @returns {string}
 */
const tail = (text, lines = 60) => text.trimEnd().split('\n').slice(-lines).join('\n');

if (process.argv[2] === '--self-test') {
  const assert = require('assert');
  assert.strictEqual(decide(0, true), 'pass');
  assert.strictEqual(decide(2, true), 'pass');
  assert.strictEqual(decide(0, false), 'retry');
  assert.strictEqual(decide(1, false), 'retry');
  assert.strictEqual(decide(2, false), 'handback');
  assert.strictEqual(tail('a\nb\nc\n', 2), 'b\nc');
  console.log('self-test OK');
} else {
  let input = '';
  process.stdin.on('data', d => (input += d)).on('end', () => {
    const { session_id: session = 'default', stop_hook_active: continuing } = JSON.parse(input || '{}');
    const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
    if (COMMAND.startsWith('{{')) return;
    if (!spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).stdout.trim()) return;

    const counter = path.join(os.tmpdir(), `claude-verify-${String(session).replace(/[^\w-]/g, '')}`);
    const failedBefore = continuing && fs.existsSync(counter) ? Number(fs.readFileSync(counter, 'utf8')) || 0 : 0;
    const run = spawnSync(COMMAND, { cwd: dir, shell: true, encoding: 'utf8', timeout: 14 * 60 * 1000 });
    const passed = run.status === 0;
    const action = decide(failedBefore, passed);

    if (action === 'retry') {
      fs.writeFileSync(counter, String(failedBefore + 1));
      process.stderr.write(`The project's checks fail (\`${COMMAND}\`). Fix the cause, not the test, then finish:\n${tail(`${run.stdout || ''}${run.stderr || ''}`) || run.error?.message || ''}\n`);
      process.exit(2);
    }
    fs.rmSync(counter, { force: true });
    if (action === 'handback') {
      console.log(JSON.stringify({ systemMessage: `The project's checks still fail after ${MAX_FIXES} fixes: the agent stopped. Read its last message, then decide how to go on.` }));
    }
  });
}
