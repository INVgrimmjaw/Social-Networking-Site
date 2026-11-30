import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service';
import { listNotificationsSchema, notificationParamsSchema } from './notifications.validators';

// GET /api/notifications?limit=20&cursor=<nextCursor from the previous page>: newest first.
export const list = async (req: Request, res: Response) => {
  const page = await listNotifications(req.user!.userId, parseInput(listNotificationsSchema, req.query));
  res.status(200).json(new ApiResponse(200, page));
};

// GET /api/notifications/unread: how many are unread, for the badge in the header.
export const unread = async (req: Request, res: Response) => {
  const unreadCount = await countUnreadNotifications(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { unreadCount }));
};

// POST /api/notifications/:notificationId/read
export const markRead = async (req: Request, res: Response) => {
  const { notificationId } = parseInput(notificationParamsSchema, req.params);
  await markNotificationRead(req.user!.userId, notificationId);
  res.status(200).json(new ApiResponse(200, null, 'Marked as read'));
};

// POST /api/notifications/read-all
export const markAllRead = async (req: Request, res: Response) => {
  await markAllNotificationsRead(req.user!.userId);
  res.status(200).json(new ApiResponse(200, null, 'All marked as read'));
};
