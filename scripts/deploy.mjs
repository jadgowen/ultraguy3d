// Publish the game to GitHub Pages, the same way the 2D game does.
//
//   npm run deploy
//
// Builds (typecheck + tests + Vite), then pushes dist/ as the only commit on the `gh-pages`
// branch of `origin`. Pages serves that branch at https://3d.ultraguy.net/.
// Needs an `origin` remote on GitHub, with Pages set to deploy from the `gh-pages` branch.

import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const root = new URL('..', import.meta.url).pathname;

try {
  execSync('git remote get-url origin', { cwd: root, stdio: 'ignore' });
} catch {
  console.error('No `origin` remote: create a GitHub repository for this game and add it as origin first.');
  process.exit(1);
}

run('npm run build', root);

const dir = mkdtempSync(join(tmpdir(), 'ultraguy3d-pages-'));
try {
  // A throwaway worktree, so the push uses this repo's remote and credentials.
  run(`git worktree add --detach "${dir}"`, root);
  run('git checkout --orphan gh-pages-build', dir);
  run('git rm -rf --quiet .', dir);
  cpSync(join(root, 'dist'), dir, { recursive: true });
  writeFileSync(join(dir, '.nojekyll'), ''); // serve files as-is
  writeFileSync(join(dir, 'CNAME'), '3d.ultraguy.net\n'); // keeps the game at its own address
  run('git add -A', dir);
  const rev = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
  run(`git commit --quiet -m "Deploy ${rev}"`, dir);
  run('git push --force origin HEAD:gh-pages', dir);
} finally {
  execSync(`git worktree remove --force "${dir}"`, { cwd: root });
  execSync('git branch -D gh-pages-build', { cwd: root, stdio: 'ignore' });
  rmSync(dir, { recursive: true, force: true });
}
console.log('\nDeployed. Pages updates within a minute or two.');
