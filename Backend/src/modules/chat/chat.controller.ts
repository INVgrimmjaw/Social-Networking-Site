import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import * as chat from './chat.service';
import {
  conversationParamsSchema,
  markReadSchema,
  messagesQuerySchema,
  sendMessageSchema,
  startConversationSchema,
} from './chat.validators';

const conversationIdOf = (req: Request) => parseInput(conversationParamsSchema, req.params).conversationId;

// GET /api/chat/conversations: the user's chats, newest message first.
export const listConversations = async (req: Request, res: Response) => {
  const conversations = await chat.listConversations(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { conversations }));
};

// POST /api/chat/conversations { userId }: opens the chat with that user, creating it the first time.
export const startConversation = async (req: Request, res: Response) => {
  const { userId } = parseInput(startConversationSchema, req.body);
  const conversation = await chat.startDirectConversation(req.user!.userId, userId);
  res.status(200).json(new ApiResponse(200, { conversation }));
};

// GET /api/chat/conversations/:conversationId
export const getConversation = async (req: Request, res: Response) => {
  const conversation = await chat.getConversation(req.user!.userId, conversationIdOf(req));
  res.status(200).json(new ApiResponse(200, { conversation }));
};

// GET /api/chat/conversations/:conversationId/messages?limit=30, plus before=<messageId> or after=<messageId>
export const listMessages = async (req: Request, res: Response) => {
  const conversationId = conversationIdOf(req);
  const query = parseInput(messagesQuerySchema, req.query);
  const page = await chat.listMessages(req.user!.userId, { conversationId, ...query });
  res.status(200).json(new ApiResponse(200, page));
};

// POST /api/chat/conversations/:conversationId/messages { body }
export const sendMessage = async (req: Request, res: Response) => {
  const conversationId = conversationIdOf(req);
  const { body } = parseInput(sendMessageSchema, req.body);
  const message = await chat.sendMessage(req.user!.userId, conversationId, body);
  res.status(201).json(new ApiResponse(201, { message }, 'Message sent'));
};

// POST /api/chat/conversations/:conversationId/read { messageId }: the newest message the user has seen.
export const markRead = async (req: Request, res: Response) => {
  const conversationId = conversationIdOf(req);
  const { messageId } = parseInput(markReadSchema, req.body);
  await chat.markRead(req.user!.userId, conversationId, messageId);
  res.status(200).json(new ApiResponse(200, null, 'Marked as read'));
};

// GET /api/chat/unread: how many chats have unread messages, for the badge in the header.
export const unread = async (req: Request, res: Response) => {
  const unreadConversations = await chat.countUnreadConversations(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { unreadConversations }));
};
