// Claude Code hook (PreToolUse, Bash and PowerShell): a commit that changes the site or the pieces
// must bring README.md along, so the page on GitHub never describes an older site.
// A commit whose message says "README: no change" passes, for changes no visitor would notice.
import { execFileSync } from 'node:child_process'

let input = ''
for await (const chunk of process.stdin) input += chunk
const { tool_input: { command = '' } = {}, cwd = process.cwd() } = JSON.parse(input || '{}')
if (!/\bgit\b(\s+-C\s+\S+)?\s+commit\b/.test(command) || /--amend\b.*--no-edit|README: no change/.test(command)) process.exit(0)

// commands often begin with `cd <worktree> &&`; Git Bash spells E:\ as /e/
const unix = (p) => p.replace(/^['"]|['"]$/g, '').replace(/^\/([a-z])\//i, (_, d) => `${d.toUpperCase()}:/`)
const place = command.match(/\bgit\s+-C\s+(\S+)/)?.[1] ?? command.match(/^\s*cd\s+(\S+)\s*(&&|;)/)?.[1]
const dir = place ? unix(place) : cwd
const git = (...a) => {
  try {
    return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).split('\n').filter(Boolean)
  } catch {
    return []
  }
}
// only this project: another repository has its own rules
if (!git('ls-files', 'src/scene/stage.ts').length) process.exit(0)

const files = new Set(git('diff', '--cached', '--name-only'))
// `git add … && git commit` stages in the same command, and `commit -a` takes every change
const adds = [...command.matchAll(/\bgit\s+add\s+([^&;|]+)/g)].flatMap((m) => m[1].trim().split(/\s+/).filter((a) => !a.startsWith('-')))
if (adds.length) for (const f of git('status', '--porcelain', '--', ...adds)) files.add(f.slice(3))
if (/\bcommit\b[^&;|]*\s(-[a-zA-Z]*a[a-zA-Z]*|--all)\b/.test(command)) for (const f of git('diff', '--name-only')) files.add(f)

const visible = [...files].filter((f) => /^(src\/|index\.html|public\/|tools\/pieces\/)/.test(f))
if (!visible.length || files.has('README.md')) process.exit(0)
process.stderr.write(
  `This commit changes ${visible.slice(0, 4).join(', ')}${visible.length > 4 ? ' and more' : ''} but not README.md.\n` +
    'Update README.md for what visitors see or how the site is made (and CLAUDE.md if the map, commands or pitfalls changed), ' +
    'or, when nothing in the README changes, put "README: no change" in the commit message.\n',
)
process.exit(2)
