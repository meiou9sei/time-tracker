// Reads the "Packed" sections of CHANGELOG.md into a list of releases (used by build-changelog.mjs and the tests).
export function parseChangelog(log) {
  const out = []
  for (const m of log.matchAll(/^## Packed ([^\n]*)\n([\s\S]*?)(?=\n## |(?![\s\S]))/gm)) {
    const head = m[1].match(/^(\S+)(?: \d{2}:\d{2})?(?: \(([^)]*)\))? — (.+?) (\d+)\.(\d+)$/)
    if (!head) continue
    const lines = m[2].split('\n')
    const subject = (lines.find(l => /^Subject:/i.test(l)) || '').replace(/^Subject:\s*/i, '').trim()
    const items = lines.filter(l => l.startsWith('- ')).map(l => {
      const t = l.slice(2), k = t.match(/^(Added|Fixed|Changed|Removed):\s*/)
      return { kind: k ? k[1] : '', text: k ? t.slice(k[0].length) : t }
    })
    out.push({ major: +head[4], minor: +head[5], name: head[3], version: `${head[4]}.${head[5]}`, date: head[1], label: head[2] || '', subject, items })
  }
  return out
}
