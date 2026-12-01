import type { Metadata } from 'next'
import { MessagesClient } from '@/cms/components/messages/MessagesClient'
import { requirePagePermission } from '@/cms/lib/auth'
import { listMessages, messagesQuerySchema } from '@/cms/lib/messages'

// Reads the session (cookie + database) before rendering: this page blocks by design (src/app/(cms)/layout.tsx).
export const instant = false

export const metadata: Metadata = { title: 'Messages' }

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePagePermission('message:manage')
  const parsed = messagesQuerySchema.safeParse(await searchParams)
  const query = parsed.success ? parsed.data : messagesQuerySchema.parse({})
  return <MessagesClient data={await listMessages(query)} />
}
