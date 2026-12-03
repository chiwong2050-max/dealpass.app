import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createDealReport } from '../controllers/reports';
import { clientIp } from '../utils/clientIp';

const router = Router();

// A public endpoint, so throttle it per visitor to keep abuse boring.
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 reports per visitor per window
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIp,
});

router.post('/', reportLimiter, createDealReport);

export default router;
