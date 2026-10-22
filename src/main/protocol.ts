import { protocol } from 'electron'
import { createReadStream } from 'fs'
import { stat } from 'fs/promises'
import { Readable } from 'stream'

const SCHEME = 'music'

// must be called before app is ready
function registerMusicScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, stream: true } }
  ])
}

// serve local mp3 files as music://local/<encoded path> with range support,
// so that the renderer can stream them instead of loading whole files
function handleMusicProtocol(): void {
  protocol.handle(SCHEME, async request => {
    const path = decodeURIComponent(new URL(request.url).pathname.slice(1))
    if (!path.match(/^.+\.mp3$/)) {
      return new Response(null, { status: 403 })
    }

    let size: number
    try {
      size = (await stat(path)).size
    } catch {
      return new Response(null, { status: 404 })
    }

    const headers = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' }
    const range = request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/)
    if (!range) {
      return new Response(toBody(path), {
        status: 200,
        headers: { ...headers, 'Content-Length': `${size}` }
      })
    }

    const start = range[1] ? Number(range[1]) : Math.max(size - Number(range[2]), 0)
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    }
    return new Response(toBody(path, start, end), {
      status: 206,
      headers: {
        ...headers,
        'Content-Length': `${end - start + 1}`,
        'Content-Range': `bytes ${start}-${end}/${size}`
      }
    })
  })
}

function toBody(path: string, start?: number, end?: number): ReadableStream {
  return Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream
}

export { handleMusicProtocol, registerMusicScheme }
