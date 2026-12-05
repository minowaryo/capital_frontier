// Run `npm run check` against the last commit only, ignoring uncommitted work in the
// working tree. Several Claude Code sessions edit this repository in parallel, so a
// plain `npm run check` can fail on another session's work in progress.
//
// Usage: node scripts/check-head.mjs [ref]   (default ref: HEAD)
// Creates a temporary git worktree in the OS temp folder, links node_modules into it,
// runs the check there and removes the worktree. Works on Windows and macOS.
// Each run uses its own folder (mkdtemp), so several sessions can run it at the same time.
import { spawnSync } from 'node:child_process'
//
// DANGER (docs/ai-context/known-pitfalls.md): node_modules in the worktree is a link to the
// real node_modules. Deleting the worktree recursively (rm -rf, rmSync recursive,
// `git worktree remove`) while the link exists follows it on Windows and wipes the real
// node_modules. Always unlink the link first, and never delete the folder if that fails.
import { existsSync, lstatSync, mkdtempSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ref = process.argv[2] ?? 'HEAD'
const root = resolve('.')
// A fresh, empty folder per run; git worktree add accepts an existing empty folder.
const dir = mkdtempSync(join(tmpdir(), 'cf-check-head-'))
const link = join(dir, 'node_modules')

function git(...args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`)
  return r.stdout.trim()
}

/** Remove the node_modules link itself (never its target). Returns true when no link remains. */
function unlinkNodeModules() {
  let st
  try {
    st = lstatSync(link)
  } catch {
    return true // nothing there
  }
  if (!st.isSymbolicLink()) {
    console.error(`${link} is not a link; refusing to delete the worktree`)
    return false
  }
  unlinkSync(link)
  return !existsSync(link)
}

/** Delete the temporary worktree, but only after the node_modules link is gone. */
function cleanup() {
  if (!existsSync(dir)) return
  if (!unlinkNodeModules()) {
    console.error(`left ${dir} in place; remove its node_modules link by hand first`)
    process.exit(1)
  }
  spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: root })
  rmSync(dir, { recursive: true, force: true })
  git('worktree', 'prune')
}

let status = 1
try {
  git('worktree', 'prune')
  git('worktree', 'add', '--detach', dir, ref)
  console.log(`checking ${git('log', '--oneline', '-1', ref)}`)
  // 'junction' is used on Windows (no admin rights needed); ignored elsewhere.
  symlinkSync(join(root, 'node_modules'), link, 'junction')
  const r = spawnSync('npm', ['run', 'check'], { cwd: dir, stdio: 'inherit', shell: true })
  status = r.status ?? 1
} finally {
  cleanup()
}
console.log(status === 0 ? 'check:head passed' : 'check:head FAILED')
process.exit(status)
