import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { config } from '../config.js'

const cache = new Map()

function libDir() {
  const srcLib = path.join(config.botDir, 'src', 'lib')
  if (existsSync(srcLib)) return srcLib
  return path.join(config.botDir, 'lib')
}

export function botLibPath(...segments) {
  return path.join(libDir(), ...segments)
}

export async function botLib(file) {
  if (cache.has(file)) return cache.get(file)
  const target = botLibPath(file)
  if (!existsSync(target)) {
    throw new Error(`No se encontró el módulo del bot: ${target}. Ajusta BOT_DIR.`)
  }
  const mod = await import(pathToFileURL(target).href)
  cache.set(file, mod)
  return mod
}

export function botAvailable() {
  return existsSync(libDir())
}
