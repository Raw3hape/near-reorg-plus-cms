import { connection } from 'next/server'
import { leaveReview } from '@/cms/lib/review/redeem'

// Leave review mode in this browser: clears the review cookies. Codes are always 10 characters, so "off" is never one.
export async function GET() {
  await connection()
  return leaveReview()
}
