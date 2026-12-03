import { connection } from 'next/server'
import { requirePermission } from '@/cms/lib/auth'
import { json, route } from '@/cms/lib/http'
import { STAFF_UI_COOKIE_HOURS } from '@/cms/lib/review/config'
import { staffUiCookie } from '@/cms/lib/review/redeem'

// Shows the comments widget to a CMS user on the site (Open site in review mode, and the inbox's links to a comment's page).
// It sets only the readable cookie that loads the widget: on /api/review the CMS session itself is what lets them in.
export const POST = route(async () => {
  await connection()
  await requirePermission('review:manage')
  const res = json({ ok: true })
  res.headers.append('set-cookie', staffUiCookie(STAFF_UI_COOKIE_HOURS))
  return res
})
