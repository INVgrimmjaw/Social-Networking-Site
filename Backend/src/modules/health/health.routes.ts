import { Router } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { healthRepository } from './health.repository';

const router = Router();

// GET /api/health: for the host or load balancer to check the app is up. 200 when the database answers,
// 503 when it doesn't, so a broken instance is taken out of rotation. No login, no details about the setup.
router.get('/', async (_req, res) => {
  try {
    await healthRepository.ping();
    res.status(200).json(new ApiResponse(200, { status: 'ok', database: 'ok' }));
  } catch {
    res.status(503).json({ success: false, statusCode: 503, message: 'Database unavailable', errors: [] });
  }
});

export default router;
