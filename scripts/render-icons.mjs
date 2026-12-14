import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import sharp from 'sharp'

const edge = [
  process.env.PIKO_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find(path => path && existsSync(path))
if (!edge) throw new Error('Set PIKO_BROWSER to an installed Chromium browser.')
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','1437','--strictPort'], { stdio:'ignore' })
let browser
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch('http://127.0.0.1:1437/icon-render.html')).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve,200))
  }
  browser = await chromium.launch({ executablePath:edge, headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport:{ width:1024,height:1024 } })
  page.on('pageerror', error => console.error(error))
  page.on('console', message => { if (message.type() === 'error') console.error(message.text()) })
  await page.goto('http://127.0.0.1:1437/icon-render.html')
  await page.waitForFunction(() => window.iconReady)
  const master = await page.locator('#art').screenshot({ omitBackground:true })
  await page.locator('#tile').evaluate(el => el.remove())
  const head = await page.locator('#art').screenshot({ omitBackground:true })
  await mkdir('src-tauri/icons',{recursive:true})
  await mkdir('public/brand',{recursive:true})
  const images = new Map()
  for (const size of [1024,512,256,128,64,48,32,24,16]) {
    const png = await sharp(master).resize(size,size).png().toBuffer()
    await writeFile(`src-tauri/icons/${size}.png`,png)
    if (size <= 256) images.set(size,png)
  }
  const directory = Buffer.alloc(6+16*images.size)
  directory.writeUInt16LE(1,2); directory.writeUInt16LE(images.size,4)
  let position = directory.length, index = 6
  for (const [size,png] of images) {
    directory[index] = directory[index+1] = size % 256
    directory.writeUInt16LE(1,index+4); directory.writeUInt16LE(32,index+6)
    directory.writeUInt32LE(png.length,index+8); directory.writeUInt32LE(position,index+12)
    position += png.length; index += 16
  }
  await writeFile('src-tauri/icons/icon.ico',Buffer.concat([directory,...images.values()]))
  await sharp(head).trim().resize(30,30,{fit:'contain',background:'#00000000'}).extend({top:1,bottom:1,left:1,right:1,background:'#00000000'}).toFile('src-tauri/icons/tray.png')
  await writeFile('public/brand/piko.png',images.get(128))
} finally {
  await browser?.close()
  server.kill()
}
