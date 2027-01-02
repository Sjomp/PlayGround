import { readFileSync, readlinkSync, readdirSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

// Follow only a single foreground shell chain from our tmux pane. A different
// listener alone proves nothing (bundlers often start auxiliary servers).
export function pythonPreviewPort(pane) {
  try {
    for (let pid = Number(pane), depth = 0; pid > 0 && depth < 6; depth++) {
      const root = '/proc/' + pid
      const exe = basename(readlinkSync(root + '/exe'))
      const read = path => readFileSync(root + path, 'utf8').trim()
      if (['bash', 'dash', 'sh', 'zsh'].includes(exe)) {
        const children = read('/task/' + pid + '/children').split(/\s+/)
        if (children.length !== 1) return
        pid = Number(children[0])
        continue
      }
      if (!/^python3(?:\.\d+)?$/.test(exe)) return
      const [, mode, module, arg] = read('/cmdline').split('\0')
      if (mode !== '-m' || module !== 'http.server' || !/^\d+$/.test(arg)) return
      const stat = read('/stat')
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
      if (fields[2] !== fields[5]) return // process group must own the terminal
      const sockets = new Set(readdirSync(root + '/fd').map(fd => readlinkSync(root + '/fd/' + fd)))
      for (const family of ['tcp', 'tcp6']) {
        for (const line of read('/net/' + family).split('\n')) {
          const row = line.trim().split(/\s+/)
          if (row[3] === '0A' && sockets.has('socket:[' + row[9] + ']') && parseInt(row[1].split(':')[1], 16) === Number(arg)) return Number(arg)
        }
      }
      return
    }
  } catch { /* Process exited or procfs unavailable. Keep the normal readiness check. */ }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = pythonPreviewPort(process.argv[2])
  if (port && port !== Number(process.env.PORT)) {
    console.error('Preview port mismatch: python http.server listens on ' + port + '. Serve on PORT=' + process.env.PORT + ' in start.sh.')
    process.exitCode = 64
  }
}
