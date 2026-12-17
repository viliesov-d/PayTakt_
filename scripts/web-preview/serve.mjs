// Private QA only. The public-facing port serves the isolated bundle and two
// loopback emulators. Never proxy arbitrary URLs, cookies or emulator admin APIs.
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {readFile, stat} from 'node:fs/promises'
import {createServer, request} from 'node:http'
import {createRequire} from 'node:module'
import {extname, resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {projectId, seed} from './fixtures.mjs'

const assets = resolve('.firebase/paytakt-preview')
const tools = resolve(process.argv[2])
const jar = resolve(tools, 'firestore.jar')
const host = '127.0.0.1'
const dbPort = 8180
const {createApp} = createRequire(resolve(tools, 'package.json'))('./node_modules/firebase-tools/lib/emulator/auth/server.js')
const index = await readFile(assets + '/index.html', 'utf8')
if (!index.includes('<title>Тест A1 · PayTakt')) throw Error('Build the preview first')
if (createHash('sha256').update(await readFile(jar)).digest('hex') !==
    '9d43599ed6151199e8d604dc87fac51218e49e5f3a48519b1ae560bbe5e3382d') throw Error('Unexpected Firestore Emulator')
await stat('firestore.rules')

const auth = createServer(await createApp(projectId, 2)).listen(0, host)
await once(auth, 'listening')
const authPort = auth.address().port
const firestore = spawn('java', [
  '-XX:ActiveProcessorCount=4', '-Xmx512m', '-jar', jar, '--host', host, '--port', String(dbPort),
  '--project_id', projectId, '--single_project_mode', '--single_project_mode_error', '--rules', resolve('firestore.rules'),
], {stdio: 'ignore'})
process.on('exit', () => firestore.kill())
process.once('SIGTERM', () => process.exit(0))
process.once('SIGINT', () => process.exit(0))
firestore.once('exit', () => process.exit(1))
for (let i = 0; i < 100; i++) {
  if (await fetch(`http://${host}:${dbPort}/`).then(res => res.ok, () => false)) break
  if (i === 99) throw Error('Firestore Emulator unavailable')
  await delay(100)
}
await seed(authPort, dbPort)

const types = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json'}
const authPaths = new Set([
  '/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken',
  '/identitytoolkit.googleapis.com/v1/accounts:lookup',
  '/securetoken.googleapis.com/v1/token',
])
const database = 'projects/' + projectId + '/databases/(default)'
const documents = '/v1/' + database + '/documents'
const dbPaths = new Set([documents + ':batchGet', documents + ':commit', documents + ':runQuery',
  documents + ':beginTransaction', documents + ':rollback'])

function forward(req, res, port) {
  const headers = {}
  for (const key of ['content-type', 'content-length', 'x-http-session-id', 'x-goog-api-client', 'x-goog-request-params']) {
    if (req.headers[key]) headers[key] = req.headers[key]
  }
  if (port === dbPort && /^Bearer [\w-]+\.[\w-]+\.$/.test(req.headers.authorization)) {
    headers.authorization = req.headers.authorization
  }
  // The Java emulator may close a socket between consecutive long polls.
  // Use a fresh loopback connection, never replay a write after a disconnect.
  const upstream = request({host, port, path: req.url, headers, method: req.method, agent: false}, response => {
    for (const key of ['content-type', 'x-http-session-id', 'x-client-wire-protocol']) {
      if (response.headers[key]) res.setHeader(key, response.headers[key])
    }
    res.writeHead(response.statusCode)
    response.pipe(res)
    response.on('error', () => res.destroy())
  })
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502)
    res.end()
  })
  res.on('close', () => upstream.destroy())
  req.pipe(upstream)
}

createServer(async (req, res) => {
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-robots-tag', 'noindex, nofollow')
  res.setHeader('referrer-policy', 'no-referrer')
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('content-security-policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
  try {
    const {pathname, searchParams} = new URL(req.url, 'http://localhost')
    if (req.url.split('?')[0] !== pathname) return res.writeHead(400).end()
    if (req.method === 'POST' && authPaths.has(pathname)) return forward(req, res, authPort)
    if (req.method === 'POST' && dbPaths.has(pathname)) return forward(req, res, dbPort)
    if (['GET', 'POST'].includes(req.method) &&
        /^\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel$/.test(pathname) &&
        searchParams.get('database') === database) return forward(req, res, dbPort)
    const file = pathname === '/' ? '/index.html' : pathname
    if (!['GET','HEAD'].includes(req.method) ||
        !/^\/(index\.html|assets\/[\w.-]+\.(js|css)|favicon\.svg|pwa-(192|512)\.png|manifest\.webmanifest)$/.test(file)) {
      return res.writeHead(404).end()
    }
    const body = await readFile(assets + file)
    res.writeHead(200, {'content-type': types[extname(file)]}).end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(3000, '0.0.0.0', () => console.log('PayTakt A1 · 3000'))
