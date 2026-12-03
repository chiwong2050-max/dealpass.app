import { Request } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';

/**
 * Resolve the true visitor IP. Behind Cloudflare (and nginx) the edge sets
 * CF-Connecting-IP / X-Real-IP, so we key limits per visitor rather than per
 * proxy hop (otherwise one shared proxy IP would throttle everyone).
 *
 * IPv6 addresses are normalized to their subnet so limits cannot be bypassed by
 * rotating addresses.
 */
export const clientIp = (req: Request): string => {
  const cf = req.headers['cf-connecting-ip'];
  const real = req.headers['x-real-ip'];
  const raw =
    (Array.isArray(cf) ? cf[0] : cf) ||
    (Array.isArray(real) ? real[0] : real) ||
    req.ip ||
    req.socket.remoteAddress ||
    '';
  return raw ? ipKeyGenerator(raw) : 'unknown';
};
