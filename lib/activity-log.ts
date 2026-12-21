import { fetchProfile, type SendResult } from "@/lib/instagram-api"

type EventStatus = "sent" | "failed" | "no_match" | "skipped" | "unknown_account" | "error"

/**
 * None of these helpers throw: a bookkeeping failure must never stop a reply.
 * supabase-js returns errors instead of throwing, so each result is checked.
 */

/** One row per handled comment / story / DM, so "did Meta deliver it, and what happened?" has an answer. */
export async function logWebhookEvent(
  supabase: any,
  event: { type: "comment" | "story" | "dm" | "unresolved"; userId: string | number | null; status: EventStatus; data?: Record<string, unknown> },
) {
  try {
    const { error } = await supabase.from("webhook_events").insert({
      event_type: event.type,
      user_id: event.userId,
      data: { status: event.status, ...event.data },
    })
    if (error) console.error("[activity] Failed to save webhook event:", error.message)
  } catch (e) {
    console.error("[activity] Failed to save webhook event:", e)
  }
}

/** Storable form of a send result. Network errors are Error objects, which JSON turns into {}. */
export function summarizeSend(result: SendResult | null | undefined) {
  if (!result) return null
  if (result.ok) return { ok: true, id: result.id ?? null }
  const e = result.error
  return { ok: false, error: e instanceof Error ? e.message : (e ?? "unknown error") }
}

async function getOrCreateConversation(supabase: any, user: any, recipientId: string, knownUsername?: string) {
  const find = () =>
    supabase.from("conversations").select("id").eq("user_id", user.id).eq("recipient_id", recipientId).maybeSingle()

  const now = new Date().toISOString()
  const { data: existing, error: findError } = await find()
  if (findError) throw new Error(findError.message)
  if (existing) {
    await supabase.from("conversations").update({ last_message_at: now }).eq("id", existing.id)
    return existing.id as string
  }

  const username =
    knownUsername || (await fetchProfile(user.access_token, recipientId))?.username || `cnt_${recipientId.slice(0, 5)}...`
  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ user_id: user.id, recipient_id: recipientId, recipient_username: username, last_message_at: now })
    .select("id")
    .single()
  if (created) return created.id as string

  // Another invocation created it between the lookup and the insert.
  if (error?.code === "23505") {
    const { data: raced } = await find()
    if (raced) return raced.id as string
  }
  throw new Error(error?.message || "conversation insert returned no row")
}

/** Save a DM that Instagram accepted (plus the comment that triggered it) so the inbox and dashboard show it. */
export async function saveSentMessage(
  supabase: any,
  params: {
    user: any
    accountId: string
    recipientId: string
    recipientUsername?: string
    text: string
    result: SendResult
    comment?: { id: string; text: string; receivedAt: string }
  },
) {
  const { user, accountId, recipientId, recipientUsername, text, result, comment } = params
  try {
    const conversationId = await getOrCreateConversation(supabase, user, recipientId, recipientUsername)
    const base = { conversation_id: conversationId, user_id: user.id }
    const rows = [
      ...(comment
        ? [{
            ...base,
            id: `comment_${comment.id}`,
            sender_id: recipientId,
            sender_username: recipientUsername || "User",
            content: `[Comment] ${comment.text}`,
            is_from_instagram: true,
            created_at: comment.receivedAt,
          }]
        : []),
      {
        ...base,
        id: result.id || `mid_reply_${Date.now()}_${Math.random()}`,
        sender_id: accountId,
        sender_username: user.username,
        content: text,
        is_from_instagram: false,
        created_at: new Date().toISOString(),
      },
    ]
    const { error } = await supabase.from("messages").upsert(rows, { onConflict: "id", ignoreDuplicates: true })
    if (error) throw new Error(error.message)
  } catch (e) {
    console.error("[activity] Failed to save sent message:", e)
  }
}
