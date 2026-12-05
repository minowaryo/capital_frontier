// Starts Vitest from a cwd whose Windows drive letter is upper case.
//
// Why: when the cwd is "c:\..." (lower case), Vitest 5 loads its own modules from both
// file:///C:/... and file:///c:/..., so `describe` sees an uninitialized runner and fails
// with "Cannot read properties of undefined (reading 'config')". See
// docs/ai-context/known-pitfalls.md. On macOS / Linux this is a plain pass-through.
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const cwd = process.cwd()
const root = /^[a-z]:/.test(cwd) ? cwd[0].toUpperCase() + cwd.slice(1) : cwd
// Resolve Vitest from the normalized root so every module path uses the same drive letter.
const vitestBin = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')

const result = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
