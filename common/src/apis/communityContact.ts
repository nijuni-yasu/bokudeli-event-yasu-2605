import { z } from 'zod'

/**
 * communityContact Callable のリクエスト。
 * 送信者の名前・メールアドレス・プロフィール URL はサーバーが `request.auth.uid` から解決するため受け取らない（#2441）。
 * 旧クライアントが送る user_* などの余分なキーは parse 時に捨てる。
 */
export const communityContactRequestSchema = z.object({
  community_id: z.string().nonempty(),
  mail_title: z.string().nonempty(),
  mail_message: z.string().nonempty(),
})

export type CommunityContactRequest = z.infer<typeof communityContactRequestSchema>
