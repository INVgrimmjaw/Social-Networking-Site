import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { sendContactMessage } from './contact.service';
import { contactMessageSchema } from './contact.validators';

// POST /api/contact { message, email? }: a message from the site's Contact box, emailed to you.
export const send = async (req: Request, res: Response) => {
  await sendContactMessage(parseInput(contactMessageSchema, req.body));
  res.status(200).json(new ApiResponse(200, null, 'Message sent'));
};
