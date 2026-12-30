import { NextResponse } from 'next/server'
import { TWO_STEP_COOKIE, twoStepCookieBase } from '@/lib/twoStepCookie'

export const dynamic = "force-dynamic"

export async function POST() {
    const res = NextResponse.json({ message: 'Logged out'})
    res.cookies.set('auth-token', '', {
        httpOnly: true,
        path: '/',
        maxAge: 0,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production'
    })
    res.cookies.set(TWO_STEP_COOKIE, '', { ...twoStepCookieBase, maxAge: 0 })
  return res
}