import { Request, Response, NextFunction } from 'express';
import prisma from '../prisma';
import { InternalServerError } from '../utils/errors';
import { clientIp } from '../utils/clientIp';

// Tap-friendly reasons a visitor can pick when reporting a deal.
export const REPORT_REASONS = ['ended', 'wrong_details', 'duplicate', 'other'] as const;

const THANK_YOU = "Thank you! We'll check this deal. Nothing changes until we have checked it.";
const TOO_FAST = 'Just a moment, then tap Send again.';
const MIN_FILL_MS = 1200;
const MAX_NOTE = 500;

/** Remove any HTML tags / control characters and bound the length of the note. */
const cleanNote = (value: string): string =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NOTE);

/**
 * Public "Report a problem" submission for a deal.
 *
 * Reports are stored for admin review only - nothing here changes or
 * unpublishes the deal, and no secret is ever needed in the client.
 */
export const createDealReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body || {};

    // Hidden honeypot. A real visitor never fills this, so return the calm
    // thank-you without storing anything.
    const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
    if (honeypot) return res.status(200).json({ ok: true, message: THANK_YOU });

    // Fill time is measured in the browser (ms since the panel opened). Anything
    // under 1.2s is almost certainly not a person typing a reason.
    const elapsedMs = Number(body.elapsedMs);
    if (!Number.isFinite(elapsedMs) || elapsedMs < MIN_FILL_MS) {
      return res.status(400).json({ ok: false, message: TOO_FAST });
    }

    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!(REPORT_REASONS as readonly string[]).includes(reason)) {
      return res.status(400).json({ ok: false, message: 'Please choose a reason.' });
    }

    const offerId = typeof body.offerId === 'string' ? body.offerId.trim() : '';
    const note = typeof body.note === 'string' ? cleanNote(body.note) : '';

    // Only store reports about a deal that really exists. Unknown ids get the
    // same calm thank-you so the endpoint does not reveal which ids are real.
    const offer = offerId
      ? await prisma.offer.findFirst({ where: { id: offerId }, select: { id: true, businessId: true } })
      : null;
    if (!offer) return res.status(200).json({ ok: true, message: THANK_YOU });

    await prisma.dealReport.create({
      data: {
        offerId: offer.id,
        businessId: offer.businessId,
        reason,
        note: note || null,
        ip: clientIp(req),
      },
    });

    res.status(201).json({ ok: true, message: THANK_YOU });
  } catch (error) {
    next(new InternalServerError('Failed to save report.'));
  }
};
