import { Router } from 'express';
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

const router = Router();

// Every chat route needs a logged-in user.
router.use(requireAuth);

router.get('/conversations', listConversations);
router.post('/conversations', startConversation);
router.get('/conversations/:conversationId', getConversation);
router.get('/conversations/:conversationId/messages', listMessages);
router.post('/conversations/:conversationId/messages', sendMessage);
router.post('/conversations/:conversationId/read', markRead);
router.get('/unread', unread);

export default router;
