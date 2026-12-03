import { connection } from 'next/server'
import { openReviewLink } from '@/cms/lib/review/redeem'

// A review link (Comments in the CMS): sets the review cookies and goes on to the site (src/cms/lib/review/redeem.ts).
export async function GET(req: Request, ctx: RouteContext<'/r/[code]'>) {
  await connection()
  const { code } = await ctx.params
  return openReviewLink(req, code)
}
