import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

export async function ffmpeg(args) {
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args])
}

export async function ffmpegProbe(args) {
  try {
    const { stdout, stderr } = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args])
    return { ok: true, stdout, stderr }
  } catch (error) {
    return { ok: false, stdout: error.stdout || '', stderr: error.stderr || error.message || '' }
  }
}
