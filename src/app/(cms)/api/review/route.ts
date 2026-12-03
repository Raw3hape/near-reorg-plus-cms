import { connection } from 'next/server'
import { serveReview } from '@/cms/lib/review/handler'

// SitePing's endpoint for the comments (Comments in the CMS): the site's widget and the CMS inbox both call it. Public in the sense
// that src/proxy.ts does not cover it; src/cms/lib/review/access.ts lets in a CMS session with review:manage or an active review
// link's cookie, and nobody else. Always dynamic (connection()): nothing here is prerendered at build time.

export async function GET(req: Request) {
  await connection()
  return serveReview(req, 'GET')
}
export async function POST(req: Request) {
  await connection()
  return serveReview(req, 'POST')
}
export async function PATCH(req: Request) {
  await connection()
  return serveReview(req, 'PATCH')
}
export async function DELETE(req: Request) {
  await connection()
  return serveReview(req, 'DELETE')
}
export async function OPTIONS(req: Request) {
  await connection()
  return serveReview(req, 'OPTIONS')
}
