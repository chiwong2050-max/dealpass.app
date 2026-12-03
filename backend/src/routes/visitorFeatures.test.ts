// Visitor-facing features added in one pass: typo-tolerant search and the
// public "Report a problem" endpoint. They run against the real Express app
// and the isolated SQLite test DB created by the vitest global setup.
import '../test/setup';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../app';
import prisma from '../prisma';

const DAY = 24 * 60 * 60 * 1000;
const suffix = Math.random().toString(36).slice(2, 10);

let ownerId = '';
let businessId = '';
let offerId = '';
const offerTitle = `Zygomatic destress ${suffix}`;

beforeAll(async () => {
  const owner = await prisma.user.create({
    data: {
      email: `visitor-${suffix}@dealpass.test`,
      passwordHash: 'not-a-real-hash',
      name: `Visitor Owner ${suffix}`,
      role: 'BUSINESS_OWNER',
      referralCode: `VIS${suffix.toUpperCase()}`,
    },
  });
  ownerId = owner.id;

  const business = await prisma.business.create({
    data: {
      ownerUserId: owner.id,
      legalName: `Zygomatic Spa ${suffix} Pty Ltd`,
      tradingName: `Zygomatic Spa ${suffix}`,
      description: 'A calm day spa used for the visitor feature tests.',
      city: 'Bendigo',
      country: 'AU',
      currency: 'AUD',
      timezone: 'Australia/Melbourne',
      email: owner.email,
      categoryTags: '',
      status: 'ACTIVE',
    },
  });
  businessId = business.id;

  const offer = await prisma.offer.create({
    data: {
      businessId: business.id,
      title: offerTitle,
      shortDescription: 'A relaxing spa deal used for typo search tests.',
      status: 'ACTIVE',
      validFrom: new Date(Date.now() - DAY),
      validTo: new Date(Date.now() + 30 * DAY),
      country: 'AU',
      city: 'Bendigo',
      currency: 'AUD',
      timezone: 'Australia/Melbourne',
      creditCost: 1,
      primaryPromotionTypeCode: 'DEAL',
    },
  });
  offerId = offer.id;
});

afterAll(async () => {
  await prisma.dealReport.deleteMany({ where: { offerId } });
  await prisma.offer.deleteMany({ where: { id: offerId } });
  if (businessId) await prisma.business.deleteMany({ where: { id: businessId } });
  if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
  await prisma.$disconnect();
});

describe('GET /api/offers — typo-tolerant search', () => {
  it('finds the deal with a one-letter typo and says "Showing results for ..."', async () => {
    const res = await request(app).get('/api/offers').query({ keyword: 'zygomatik' });

    expect(res.status).toBe(200);
    expect(res.body.searchHint).toBeTruthy();
    expect(res.body.searchHint.corrected).toBe('zygomatic');
    expect(res.body.searchHint.message).toContain('Showing results for');
    const ids = (res.body.offers || []).map((offer: any) => offer.id);
    expect(ids).toContain(offerId);
  });

  it('keeps exact matches working, without a correction hint', async () => {
    const res = await request(app).get('/api/offers').query({ keyword: 'zygomatic' });

    expect(res.status).toBe(200);
    expect(res.body.searchHint).toBeUndefined();
    const ids = (res.body.offers || []).map((offer: any) => offer.id);
    expect(ids).toContain(offerId);
  });

  it('stays honest and invents nothing when nothing matches', async () => {
    const res = await request(app).get('/api/offers').query({ keyword: 'qwertyuiopzxcv' });

    expect(res.status).toBe(200);
    expect(res.body.offers).toEqual([]);
    expect(res.body.total).toBe(0);
    expect(res.body.searchHint).toBeUndefined();
  });
});

describe('POST /api/reports — report a problem', () => {
  it('stores nothing when the hidden honeypot is filled', async () => {
    const before = await prisma.dealReport.count({ where: { offerId } });

    const res = await request(app)
      .post('/api/reports')
      .send({ offerId, reason: 'ended', note: 'spam', elapsedMs: 5000, website: 'http://spam.example' });

    expect(res.status).toBe(200);
    expect(res.body.message).toContain('Thank you');
    const after = await prisma.dealReport.count({ where: { offerId } });
    expect(after).toBe(before);
  });

  it('rejects a report that was filled in too fast', async () => {
    const before = await prisma.dealReport.count({ where: { offerId } });

    const res = await request(app)
      .post('/api/reports')
      .send({ offerId, reason: 'ended', elapsedMs: 500 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Just a moment, then tap Send again.');
    const after = await prisma.dealReport.count({ where: { offerId } });
    expect(after).toBe(before);
  });

  it('stores a good report and never changes the deal itself', async () => {
    const before = await prisma.offer.findUnique({ where: { id: offerId } });

    const res = await request(app)
      .post('/api/reports')
      .send({
        offerId,
        reason: 'wrong_details',
        note: 'Price looks wrong <script>alert(1)</script>',
        elapsedMs: 2500,
      });

    expect(res.status).toBe(201);
    expect(res.body.message).toContain('Thank you');

    const report = await prisma.dealReport.findFirst({ where: { offerId }, orderBy: { createdAt: 'desc' } });
    expect(report?.reason).toBe('wrong_details');
    // HTML is stripped from the note before it is stored.
    expect(report?.note).not.toContain('<script>');
    expect(report?.status).toBe('PENDING');

    // The deal row is untouched by the report.
    const after = await prisma.offer.findUnique({ where: { id: offerId } });
    expect(after?.status).toBe(before?.status);
    expect(after?.title).toBe(before?.title);
    expect(after?.updatedAt?.getTime()).toBe(before?.updatedAt?.getTime());
  });
});
