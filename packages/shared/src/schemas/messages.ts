import { z } from "zod";
import { idSchema, isoDateTimeSchema, nullableStringSchema } from "./common.ts";

export const messageSchema = z.object({
  id: idSchema,
  sender_id: idSchema,
  receiver_id: idSchema,
  body: z.string(),
  created_at: isoDateTimeSchema,
  read_at: isoDateTimeSchema.nullable(),
});
export type Message = z.infer<typeof messageSchema>;

export const messagesResponseSchema = z.object({
  messages: z.array(messageSchema),
  nextCursor: z.string().nullable().optional(),
});
export type MessagesResponse = z.infer<typeof messagesResponseSchema>;

export const messageResponseSchema = z.object({ message: messageSchema });
export type MessageResponse = z.infer<typeof messageResponseSchema>;

export const conversationSchema = z.object({
  listingId: idSchema,
  otherId: idSchema,
  lastBody: z.string(),
  lastAt: isoDateTimeSchema,
  lastFromMe: z.boolean(),
  unread: z.number().int(),
  listing: z
    .object({
      id: idSchema,
      title: z.string(),
      imageUrl: nullableStringSchema,
    })
    .nullable(),
  other: z
    .object({
      id: idSchema,
      name: nullableStringSchema,
      avatarUrl: nullableStringSchema,
    })
    .nullable(),
});
export type Conversation = z.infer<typeof conversationSchema>;

export const conversationsResponseSchema = z.object({
  conversations: z.array(conversationSchema),
});
export type ConversationsResponse = z.infer<typeof conversationsResponseSchema>;

export const unreadRowSchema = z.object({
  listing_id: idSchema,
  sender_id: idSchema,
});
export type UnreadRow = z.infer<typeof unreadRowSchema>;

export const unreadResponseSchema = z.object({
  unread: z.array(unreadRowSchema),
});
export type UnreadResponse = z.infer<typeof unreadResponseSchema>;

export const sendMessageBodySchema = z.object({ body: z.string() });
export type SendMessageBody = z.infer<typeof sendMessageBodySchema>;
