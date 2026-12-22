// 仅代理已公开的博客数据，避免任意路径或请求头被转发。
const mirror = 'https://are-ink-data-z25fvotl.edgeone.dev'
const files = new Set(['/shelf/data.json', '/trips/map.svg', '/trips/trips.json', '/github/github.json', '/ai/tokens.json'])

export async function onRequest({request}) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}})
  const path = new URL(request.url).pathname.slice('/blog-data'.length)
  if (!files.has(path) && !/^\/shelf\/covers\/[a-z0-9_-]+\.(webp|jpe?g|png)$/i.test(path)) {
    return new Response(null, {status: 404})
  }
  try {
    const upstream = await fetch(mirror + path, {method: request.method, redirect: 'error'})
    if (!upstream.ok) return new Response(null, {status: upstream.status})
    const type = upstream.headers.get('content-type') || ''
    if (!/^(application\/json|image\/(webp|png|jpeg|svg\+xml))(;|$)/i.test(type)) throw new Error('Invalid type')
    return new Response(request.method === 'HEAD' ? null : upstream.body, {headers: {
      'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff'
    }})
  } catch {
    return new Response(null, {status: 503, headers: {'Cache-Control': 'no-store'}})
  }
}
