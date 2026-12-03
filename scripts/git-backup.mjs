import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const cwd = process.cwd();

function runGit(args, allowFailure = false) {
  try {
    return execFileSync('git', ['-c', `safe.directory=${cwd}`, ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (err) {
    if (allowFailure) return null;
    throw err;
  }
}

try {
  runGit(['config', '--global', '--add', 'safe.directory', cwd], true);

  const gitDir = join(cwd, '.git');
  if (!existsSync(gitDir)) {
    const initialized = runGit(['init', '-b', 'main'], true);
    if (initialized === null) {
      runGit(['init']);
    }
  }

  const userName = runGit(['config', 'user.name'], true);
  if (!userName) {
    runGit(['config', 'user.name', 'EcomSentrix']);
  }
  const userEmail = runGit(['config', 'user.email'], true);
  if (!userEmail) {
    runGit(['config', 'user.email', 'sentrixlab@gmail.com']);
  }

  runGit(['add', '-A']);
  const status = runGit(['status', '--porcelain']);
  if (!status) {
    console.log('[git-backup] Working tree clean — no backup commit needed.');
    process.exit(0);
  }

  const customMsg = process.argv.slice(2).join(' ').trim();
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const commitMsg = customMsg || `chore(backup): auto-backup ${timestamp}`;
  runGit(['commit', '-m', commitMsg]);
  const shortSha = runGit(['rev-parse', '--short', 'HEAD'], true) || 'unknown';
  console.log(`[git-backup] Saved local snapshot (${shortSha}): ${commitMsg}`);
} catch (err) {
  console.warn('[git-backup] Skipped:', err instanceof Error ? err.message : String(err));
  process.exit(0);
}
