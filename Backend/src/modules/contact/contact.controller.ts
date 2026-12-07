import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { sendContactMessage } from './contact.service';
import { contactMessageSchema } from './contact.validators';

// POST /api/contact { message }: a message from the site's Contact box, emailed to you with the sender's details.
export const send = async (req: Request, res: Response) => {
  await sendContactMessage(req.user!.userId, parseInput(contactMessageSchema, req.body));
  res.status(200).json(new ApiResponse(200, null, 'Message sent'));
};
