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

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS bulk_upload_staging_records (
      record_id TEXT PRIMARY KEY,
      upload_batch_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      row_number INTEGER NOT NULL,
      status TEXT NOT NULL,
      original_data JSONB NOT NULL,
      current_data JSONB NOT NULL,
      validation_errors JSONB DEFAULT '[]'::jsonb,
      remarks TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_bulk_staging_batch ON bulk_upload_staging_records (upload_batch_id);`);
  await db.query(`CREATE INDEX IF NOT EXISTS idx_bulk_staging_status ON bulk_upload_staging_records (status);`);
  schemaReady = true;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const db = getPool();
  try {
    await ensureSchema(db);

    if (req.method === 'GET') {
      const batchIdParam = req.query?.batchId;
      let targetBatchId = batchIdParam || null;

      if (!targetBatchId) {
        const latestRes = await db.query(`
          SELECT upload_batch_id
          FROM bulk_upload_staging_records
          WHERE status IN ('INVALID_PENDING', 'VALID_READY', 'CORRECTED_READY')
          ORDER BY updated_at DESC
          LIMIT 1
        `);
        if (latestRes.rows.length > 0) {
          targetBatchId = latestRes.rows[0].upload_batch_id;
        }
      }

      if (!targetBatchId) {
        return res.status(200).json({ success: true, activeBatch: null, records: [] });
      }

      const rowsRes = await db.query(
        `SELECT record_id, upload_batch_id, file_name, row_number, status, original_data, current_data, validation_errors, remarks, created_at, updated_at
         FROM bulk_upload_staging_records
         WHERE upload_batch_id = $1 AND status <> 'CANCELLED'
         ORDER BY row_number ASC`,
        [targetBatchId]
      );

      const records = rowsRes.rows;
      const fileName = records[0]?.file_name || 'Pending_Bulk_Upload.xlsx';
      return res.status(200).json({
        success: true,
        activeBatch: {
          uploadBatchId: targetBatchId,
          fileName,
          totalRecords: records.length,
          uploadedCount: records.filter(r => r.status === 'UPLOADED_SAVED').length,
          validReadyCount: records.filter(r => r.status === 'VALID_READY' || r.status === 'CORRECTED_READY').length,
          invalidPendingCount: records.filter(r => r.status === 'INVALID_PENDING').length,
        },
        records,
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const { action } = body;

      if (action === 'SAVE_BATCH') {
        const { uploadBatchId, fileName, records } = body;
        if (!uploadBatchId || !Array.isArray(records) || records.length === 0) {
          return res.status(400).json({ success: false, message: 'Missing uploadBatchId or records' });
        }

        const client = await db.connect();
        try {
          await client.query('BEGIN');
          for (const rec of records) {
            const recordId = rec.recordId || `${uploadBatchId}_R${rec.rowNumber}`;
            await client.query(
              `INSERT INTO bulk_upload_staging_records
                (record_id, upload_batch_id, file_name, row_number, status, original_data, current_data, validation_errors, remarks, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, NOW())
               ON CONFLICT (record_id) DO UPDATE SET
                 status = EXCLUDED.status,
                 current_data = EXCLUDED.current_data,
                 validation_errors = EXCLUDED.validation_errors,
                 remarks = EXCLUDED.remarks,
                 updated_at = NOW()`,
              [
                recordId,
                uploadBatchId,
                fileName || 'Bulk_Upload.xlsx',
                Number(rec.rowNumber) || 1,
                rec.status || 'INVALID_PENDING',
                JSON.stringify(rec.originalData || rec.currentData || {}),
                JSON.stringify(rec.currentData || rec.originalData || {}),
                JSON.stringify(Array.isArray(rec.validationErrors) ? rec.validationErrors : []),
                String(rec.remarks || ''),
              ]
            );
          }
          await client.query('COMMIT');
        } catch (txErr) {
          await client.query('ROLLBACK');
          throw txErr;
        } finally {
          client.release();
        }
        return res.status(200).json({ success: true, savedCount: records.length, uploadBatchId });
      }

      if (action === 'MARK_UPLOADED') {
        const { uploadBatchId, recordIds } = body;
        if (!uploadBatchId || !Array.isArray(recordIds) || recordIds.length === 0) {
          return res.status(400).json({ success: false, message: 'Missing uploadBatchId or recordIds' });
        }
        await db.query(
          `UPDATE bulk_upload_staging_records
           SET status = 'UPLOADED_SAVED', validation_errors = '[]'::jsonb, remarks = 'Uploaded – Permanently Saved', updated_at = NOW()
           WHERE upload_batch_id = $1 AND record_id = ANY($2::text[])`,
          [uploadBatchId, recordIds]
        );
        return res.status(200).json({ success: true, updatedCount: recordIds.length });
      }

      if (action === 'UPDATE_ROW') {
        const { recordId, currentData, status, validationErrors, remarks } = body;
        if (!recordId) {
          return res.status(400).json({ success: false, message: 'Missing recordId' });
        }
        await db.query(
          `UPDATE bulk_upload_staging_records
           SET current_data = $2::jsonb,
               status = $3,
               validation_errors = $4::jsonb,
               remarks = $5,
               updated_at = NOW()
           WHERE record_id = $1`,
          [
            recordId,
            JSON.stringify(currentData || {}),
            status || 'INVALID_PENDING',
            JSON.stringify(Array.isArray(validationErrors) ? validationErrors : []),
            String(remarks || ''),
          ]
        );
        return res.status(200).json({ success: true, recordId });
      }

      if (action === 'CANCEL_BATCH') {
        const { uploadBatchId } = body;
        if (!uploadBatchId) {
          return res.status(400).json({ success: false, message: 'Missing uploadBatchId' });
        }
        await db.query(
          `UPDATE bulk_upload_staging_records
           SET status = 'CANCELLED', updated_at = NOW()
           WHERE upload_batch_id = $1 AND status <> 'UPLOADED_SAVED'`,
          [uploadBatchId]
        );
        return res.status(200).json({ success: true, cancelledBatchId: uploadBatchId });
      }

      return res.status(400).json({ success: false, message: 'Unknown action' });
    }

    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (err) {
    console.error('bulk-upload-staging error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Database error' });
  }
}
