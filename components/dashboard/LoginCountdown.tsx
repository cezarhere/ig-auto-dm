"use client"

import { useEffect, useState } from "react"
import { Clock, TriangleAlert } from "lucide-react"
import { startInstagramLogin } from "@/lib/instagram-login"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WARN_WITHIN = 14 * DAY
const URGENT_WITHIN = 3 * DAY

/** Milliseconds until the login expires, updated every 30 seconds. Null when there is no valid date. */
export function useTimeLeft(expiresAt?: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 2)
    return () => clearInterval(timer)
  }, [])
  const expiry = expiresAt ? new Date(expiresAt).getTime() : NaN
  return Number.isNaN(expiry) ? null : expiry - now
}

export function formatTimeLeft(ms: number) {
  if (ms <= 0) return "Expired"
  const days = Math.floor(ms / DAY)
  const hours = Math.floor((ms % DAY) / HOUR)
  const minutes = Math.floor((ms % HOUR) / MINUTE)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${Math.max(minutes, 1)}m`
}

/** Shown from 14 days before the Instagram login expires. Auto-replies stop once it does. */
export function LoginExpiryBanner({ expiresAt, timeLeft }: { expiresAt: string; timeLeft: number }) {
  if (timeLeft > WARN_WITHIN) return null
  const expired = timeLeft <= 0
  const urgent = timeLeft <= URGENT_WITHIN
  const Icon = urgent ? TriangleAlert : Clock
  const date = new Date(expiresAt).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

  return (
    <section role={urgent ? "alert" : "status"} className={`mb-7 flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center ${urgent ? "border-destructive" : "border-border"}`}>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary ${urgent ? "text-destructive" : ""}`}><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold">{expired ? "Your Instagram login has expired" : `Your Instagram login expires in ${formatTimeLeft(timeLeft)}`}</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{expired ? "Auto-replies and DMs have stopped. Renew the login to start them again." : `Auto-replies and DMs stop on ${date} unless you renew.`}</p>
      </div>
      <button onClick={startInstagramLogin} className="inline-flex h-10 w-fit shrink-0 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Renew login</button>
    </section>
  )
}
