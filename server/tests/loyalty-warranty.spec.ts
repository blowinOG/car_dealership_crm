import { calculateLoyaltyAndWarranty } from '../src/loyalty-warranty/loyalty-warranty.service';

describe('Loyalty & Warranty calculation (Unit)', () => {
  const defaultRule = {
    vip_threshold: 3000000,
    vip_warranty_months: 60,
    base_warranty_months: 36,
    bonus_rate_pct: 1.5,
  };

  it('assigns Standard tier, 3% discount, and 36 months warranty below VIP threshold', () => {
    const result = calculateLoyaltyAndWarranty(1250000, defaultRule);
    expect(result.tier).toBe('Standard');
    expect(result.discountPct).toBe(3);
    expect(result.warrantyMonths).toBe(36);
    expect(result.earnedBonusPoints).toBe(18750);
  });

  it('assigns VIP tier, 7% discount, and 60 months warranty at exact threshold', () => {
    const result = calculateLoyaltyAndWarranty(3000000, defaultRule);
    expect(result.tier).toBe('VIP');
    expect(result.discountPct).toBe(7);
    expect(result.warrantyMonths).toBe(60);
    expect(result.earnedBonusPoints).toBe(45000);
  });

  it('assigns VIP tier above threshold and calculates bonus points accurately', () => {
    const result = calculateLoyaltyAndWarranty(4390000, defaultRule);
    expect(result.tier).toBe('VIP');
    expect(result.warrantyMonths).toBe(60);
    expect(result.earnedBonusPoints).toBe(65850);
  });

  it('never produces negative bonus points for zero amount', () => {
    const result = calculateLoyaltyAndWarranty(0, defaultRule);
    expect(result.tier).toBe('Standard');
    expect(result.earnedBonusPoints).toBe(0);
  });

  it('grants cumulative VIP when total spent across delivered deals reaches threshold', () => {
    const result = calculateLoyaltyAndWarranty(1250000, defaultRule, 4140000);
    expect(result.tier).toBe('VIP');
    expect(result.discountPct).toBe(7);
    expect(result.warrantyMonths).toBe(60);
    expect(result.earnedBonusPoints).toBe(18750);
  });
});
