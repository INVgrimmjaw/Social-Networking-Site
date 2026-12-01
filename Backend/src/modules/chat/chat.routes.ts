import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import {
  getConversation,
  listConversations,
  listMessages,
  markRead,
  sendMessage,
  startConversation,
  unread,
} from './chat.controller';
import { CHAT_RATE_LIMITS } from './chat.options';

const router = Router();

// Every chat route needs a logged-in user.
router.use(requireAuth);

router.get('/conversations', listConversations);
router.post('/conversations', rateLimit(CHAT_RATE_LIMITS.start), startConversation);
router.get('/conversations/:conversationId', getConversation);
router.get('/conversations/:conversationId/messages', listMessages);
router.post('/conversations/:conversationId/messages', rateLimit(CHAT_RATE_LIMITS.send), sendMessage);
router.post('/conversations/:conversationId/read', markRead);
router.get('/unread', unread);

export default router;
