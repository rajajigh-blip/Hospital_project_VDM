import pg from 'pg';

const { Pool } = pg;

const RAW_DATABASE_URL =
  process.env.DATABASE_URL ||
  process.env.SPRING_DATASOURCE_URL?.replace(/^jdbc:/, '') ||
  'postgresql://hospital_db_ktyo_user:QfNsJRoVnxJ0HnHyZiMWXN7PWyX6m3je@dpg-d7hstjt8nd3s73892vm0-a.oregon-postgres.render.com:5432/hospital_db_ktyo';

const DATABASE_URL = RAW_DATABASE_URL.replace(/([?&])sslmode=[^&]*(&|$)/gi, (match, p1, p2) =>
  p1 === '?' && p2 === '&' ? '?' : p2 ? p1 : ''
).replace(/[?&]$/, '');

let pool;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });
  }
  return pool;
}

function formatCanonicalCompanyCode(rawCode, id) {
  const numId = Number(id);
  if (rawCode && String(rawCode).trim() !== '') {
    const upper = String(rawCode).trim().toUpperCase();
    const stripped = upper.replace(/^(COMP-|C)0*/, '').replace(/^0+/, '');
    if (stripped && /^\d+$/.test(stripped)) {
      return `C${stripped}`;
    }
    return upper.startsWith('C') ? upper : `C${upper}`;
  }
  if (!isNaN(numId) && numId > 0) {
    return `C${numId}`;
  }
  return '';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const db = getPool();
  try {
    const result = await db.query(`
      SELECT
        id,
        company_code,
        name,
        address,
        gst_number,
        phone_number,
        bank_account_number,
        ifsc_code,
        bank_name,
        email_id
      FROM companies
      WHERE name IS NOT NULL AND TRIM(name) <> ''
      ORDER BY UPPER(TRIM(name)) ASC, id ASC
    `);

    const companies = result.rows.map((row) => {
      const idNum = Number(row.id);
      const companyCode = formatCanonicalCompanyCode(row.company_code, idNum);
      return {
        id: idNum,
        companyId: idNum,
        originalId: idNum,
        name: String(row.name || '').trim().toUpperCase(),
        companyCode,
        code: companyCode,
        address: String(row.address || '').trim(),
        gstNumber: String(row.gst_number || '').trim(),
        phoneNumber: String(row.phone_number || '').trim(),
        bankAccountNumber: String(row.bank_account_number || '').trim(),
        ifscCode: String(row.ifsc_code || '').trim().toUpperCase(),
        bankName: String(row.bank_name || '').trim().toUpperCase(),
        emailId: String(row.email_id || '').trim().toLowerCase(),
      };
    });

    return res.status(200).json({
      success: true,
      total: companies.length,
      fetchedAt: new Date().toISOString(),
      companies,
    });
  } catch (err) {
    console.error('companies-master-live error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Failed to fetch live Company Master from PostgreSQL' });
  }
}
