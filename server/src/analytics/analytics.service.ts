import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly db: DatabaseService) {}

  async getDashboard() {
    const [summaryRes, funnelRes, monthlyRes, managersRes, sourcesRes] = await Promise.all([
      this.db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM clients) AS total_clients,
          (SELECT COUNT(*)::int FROM clients WHERE client_type = 'lead') AS total_leads,
          (SELECT COUNT(*)::int FROM clients WHERE client_type = 'buyer') AS total_buyers,
          (SELECT COUNT(*)::int FROM bookings WHERE status = 'active') AS active_bookings,
          (SELECT COUNT(*)::int FROM deals) AS total_deals,
          (SELECT COUNT(*)::int FROM deals WHERE stage = 'delivered') AS delivered_deals,
          (SELECT COALESCE(SUM(amount), 0)::float8 FROM deals WHERE stage = 'delivered') AS total_revenue,
          (SELECT COALESCE(AVG(amount), 0)::float8 FROM deals WHERE stage = 'delivered') AS avg_check,
          (SELECT COUNT(*)::int FROM loyalty_accounts WHERE tier = 'VIP') AS vip_clients
      `),
      this.db.query(`
        SELECT stage, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float8 AS amount
        FROM deals
        GROUP BY stage
      `),
      this.db.query(`
        SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month,
               COUNT(*)::int AS deals_count,
               COUNT(*) FILTER (WHERE stage = 'delivered')::int AS delivered_count,
               COALESCE(SUM(amount) FILTER (WHERE stage = 'delivered'), 0)::float8 AS revenue
        FROM deals
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY DATE_TRUNC('month', created_at) ASC
      `),
      this.db.query(`
        SELECT COALESCE(u.login_or_phone, 'Не назначен') AS manager,
               COUNT(d.deal_id)::int AS total_deals,
               COUNT(d.deal_id) FILTER (WHERE d.stage = 'delivered')::int AS won_deals,
               COALESCE(SUM(d.amount) FILTER (WHERE d.stage = 'delivered'), 0)::float8 AS revenue
        FROM deals d
        LEFT JOIN users u ON u.user_id = d.manager_id
        GROUP BY u.login_or_phone
        ORDER BY revenue DESC
      `),
      this.db.query(`
        SELECT lead_source AS source, COUNT(*)::int AS count
        FROM clients
        GROUP BY lead_source
      `),
    ]);

    const summary = summaryRes.rows[0];
    const conversionPct =
      summary.total_deals > 0
        ? Number(((summary.delivered_deals / summary.total_deals) * 100).toFixed(1))
        : 0;

    return {
      summary: {
        ...summary,
        conversion_pct: conversionPct,
      },
      funnel: funnelRes.rows,
      monthlySales: monthlyRes.rows,
      managerKpi: managersRes.rows,
      leadSources: sourcesRes.rows,
    };
  }
}
