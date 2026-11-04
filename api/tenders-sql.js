import pg from 'pg';

const { Pool } = pg;

const DATABASE_URL =
  process.env.DATABASE_URL ||
  process.env.SPRING_DATASOURCE_URL?.replace(/^jdbc:/, '') ||
  'postgresql://hospital_db_ktyo_user:QfNsJRoVnxJ0HnHyZiMWXN7PWyX6m3je@dpg-d7hstjt8nd3s73892vm0-a.oregon-postgres.render.com:5432/hospital_db_ktyo?sslmode=require';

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

let schemaInitialized = false;

async function ensureSchema(db) {
  if (schemaInitialized) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS tender_audit_history (
      id BIGSERIAL PRIMARY KEY,
      reference_no VARCHAR(255) NOT NULL,
      user_name VARCHAR(255) NOT NULL,
      user_role VARCHAR(255) NOT NULL,
      action_type VARCHAR(255) NOT NULL,
      previous_data TEXT,
      updated_data TEXT,
      remarks TEXT,
      status VARCHAR(255) DEFAULT 'Recorded',
      timestamp_str VARCHAR(64) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.query(`ALTER TABLE tender_audit_history ADD COLUMN IF NOT EXISTS status VARCHAR(255) DEFAULT 'Recorded';`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS ward_medical_officer_requisitions (
      id BIGSERIAL PRIMARY KEY,
      reference_no VARCHAR(255) UNIQUE NOT NULL,
      requirement_type VARCHAR(255) NOT NULL,
      ward_name VARCHAR(255) NOT NULL,
      doctor_name VARCHAR(255),
      category VARCHAR(255),
      items_json TEXT,
      uploaded_file_name VARCHAR(500),
      uploaded_file_data TEXT,
      requirement_date VARCHAR(64),
      is_locked BOOLEAN DEFAULT FALSE,
      full_payload_json TEXT,
      status VARCHAR(255) NOT NULL DEFAULT 'DRAFT',
      forwarded_to_pharmacist BOOLEAN DEFAULT FALSE,
      forwarded_at VARCHAR(64),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS category VARCHAR(255);`);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS uploaded_file_name VARCHAR(500);`);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS uploaded_file_data TEXT;`);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS requirement_date VARCHAR(64);`);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;`);
  await db.query(`ALTER TABLE ward_medical_officer_requisitions ADD COLUMN IF NOT EXISTS full_payload_json TEXT;`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS etender_requirements (
      id BIGSERIAL PRIMARY KEY,
      requirement_id VARCHAR(255) UNIQUE NOT NULL,
      original_requirement_ref_no VARCHAR(255) NOT NULL,
      ward_name VARCHAR(255),
      doctor_name VARCHAR(255),
      category VARCHAR(255),
      item_details_json TEXT,
      selected_companies_json TEXT,
      attached_documents_json TEXT,
      quarter_period VARCHAR(255),
      quarter_display_name VARCHAR(255),
      chief_pharmacist_forwarded BOOLEAN DEFAULT FALSE,
      forwarded_date TIMESTAMP,
      forwarded_by_user VARCHAR(255),
      pharmacist_recommendation TEXT,
      ta_forwarded_to_superintendent BOOLEAN DEFAULT FALSE,
      ta_forwarded_date TIMESTAMP,
      sup_forwarded_to_jao BOOLEAN DEFAULT FALSE,
      sup_forwarded_date TIMESTAMP,
      jao_approved BOOLEAN DEFAULT FALSE,
      jao_approved_date VARCHAR(64),
      jao_approved_by VARCHAR(255),
      approved_rates_json TEXT,
      approval_history_json TEXT,
      tender_period_from VARCHAR(64),
      tender_period_to VARCHAR(64),
      tender_opening_date VARCHAR(64),
      tender_opening_status VARCHAR(64) DEFAULT 'Not Opened',
      workflow_status VARCHAR(64) DEFAULT 'WARD_PENDING',
      is_locked BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS wmo_custom_metadata (
      id BIGSERIAL PRIMARY KEY,
      meta_key VARCHAR(128) UNIQUE NOT NULL,
      meta_value_json TEXT NOT NULL,
      updated_by VARCHAR(255),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  schemaInitialized = true;
}

function formatNowIstDdMmYyyyTime() {
  const now = new Date();
  const istDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const d = String(istDate.getDate()).padStart(2, '0');
  const m = String(istDate.getMonth() + 1).padStart(2, '0');
  const y = istDate.getFullYear();
  const hh = String(istDate.getHours()).padStart(2, '0');
  const mm = String(istDate.getMinutes()).padStart(2, '0');
  const ss = String(istDate.getSeconds()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${mm}:${ss}`;
}

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function appendAuditRecord(db, { referenceNo, userName, userRole, actionType, previousData, updatedData, remarks, status, timestamp }) {
  const ref = String(referenceNo || 'N/A').trim();
  const uName = String(userName || 'System User').trim();
  const uRole = String(userRole || 'Ward Medical Officer').trim();
  const act = String(actionType || 'Save / Update').trim();
  const prev = previousData != null ? String(previousData) : 'None';
  const upd = updatedData != null ? String(updatedData) : 'Updated';
  const rem = remarks != null ? String(remarks) : '';
  const st = String(status || 'Recorded').trim();
  const ts = String(timestamp || formatNowIstDdMmYyyyTime()).trim();

  const res = await db.query(
    `INSERT INTO tender_audit_history
      (reference_no, user_name, user_role, action_type, previous_data, updated_data, remarks, status, timestamp_str, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
     RETURNING *`,
    [ref, uName, uRole, act, prev, upd, rem, st, ts]
  );
  return res.rows[0];
}

function formatRequirementRow(r) {
  const items = safeJsonParse(r.item_details_json, []);
  const documents = safeJsonParse(r.attached_documents_json, {});
  return {
    id: r.id,
    requirementId: r.requirement_id,
    originalRequirementRefNo: r.original_requirement_ref_no,
    wardName: r.ward_name,
    doctorName: r.doctor_name,
    category: r.category,
    itemDetailsJson: r.item_details_json || '[]',
    items: Array.isArray(items) ? items : [],
    selectedCompaniesJson: r.selected_companies_json,
    attachedDocumentsJson: r.attached_documents_json,
    documents: documents && typeof documents === 'object' ? documents : {},
    quarterPeriod: r.quarter_period,
    quarterDisplayName: r.quarter_display_name,
    chiefPharmacistForwarded: Boolean(r.chief_pharmacist_forwarded),
    forwardedDate: r.forwarded_date,
    forwardedByUser: r.forwarded_by_user,
    pharmacistRecommendation: r.pharmacist_recommendation,
    taForwardedToSuperintendent: Boolean(r.ta_forwarded_to_superintendent),
    taForwardedDate: r.ta_forwarded_date,
    supForwardedToJao: Boolean(r.sup_forwarded_to_jao),
    supForwardedDate: r.sup_forwarded_date,
    jaoApproved: Boolean(r.jao_approved),
    jaoApprovedDate: r.jao_approved_date,
    jaoApprovedBy: r.jao_approved_by,
    approvedRatesJson: r.approved_rates_json,
    approvalHistoryJson: r.approval_history_json,
    tenderPeriodFrom: r.tender_period_from,
    tenderPeriodTo: r.tender_period_to,
    tenderOpeningDate: r.tender_opening_date,
    tenderOpeningStatus: r.tender_opening_status || 'Not Opened',
    workflowStatus: r.workflow_status || 'WARD_PENDING',
    isLocked: Boolean(r.is_locked),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const db = getPool();
  try {
    await ensureSchema(db);
    const route = String(req.query?.route || '').trim();
    const body = typeof req.body === 'string' ? safeJsonParse(req.body, {}) : req.body || {};

    // 1. Audit History (Append-Only Immutable SQL Table `tender_audit_history`)
    if (route === 'audit-history') {
      if (req.method === 'GET') {
        const referenceNo = String(req.query?.referenceNo || '').trim();
        let rows;
        if (referenceNo) {
          const q = await db.query(
            `SELECT * FROM tender_audit_history WHERE LOWER(reference_no) LIKE LOWER($1) ORDER BY created_at DESC, id DESC LIMIT 1000`,
            [`%${referenceNo}%`]
          );
          rows = q.rows;
        } else {
          const q = await db.query(
            `SELECT * FROM tender_audit_history ORDER BY created_at DESC, id DESC LIMIT 1000`
          );
          rows = q.rows;
        }
        return res.status(200).json(
          rows.map((r) => ({
            id: r.id,
            auditId: `AUD-${r.id}`,
            referenceNo: r.reference_no,
            userName: r.user_name,
            userRole: r.user_role,
            action: r.action_type,
            actionType: r.action_type,
            previousData: r.previous_data,
            updatedData: r.updated_data,
            remarks: r.remarks,
            status: r.status || 'Recorded',
            timestamp: r.timestamp_str,
          }))
        );
      }

      if (req.method === 'POST') {
        const saved = await appendAuditRecord(db, {
          referenceNo: body.referenceNo || 'N/A',
          userName: body.userName || 'System User',
          userRole: body.userRole || 'Ward Medical Officer',
          actionType: body.actionType || body.action || 'Save / Update',
          previousData: body.previousData ?? 'None',
          updatedData: body.updatedData ?? 'Updated',
          remarks: body.remarks ?? '',
          status: body.status || 'Recorded',
          timestamp: body.timestamp,
        });
        return res.status(200).json({
          id: saved.id,
          auditId: `AUD-${saved.id}`,
          referenceNo: saved.reference_no,
          userName: saved.user_name,
          userRole: saved.user_role,
          action: saved.action_type,
          actionType: saved.action_type,
          previousData: saved.previous_data,
          updatedData: saved.updated_data,
          remarks: saved.remarks,
          status: saved.status || 'Recorded',
          timestamp: saved.timestamp_str,
          appendOnly: true,
        });
      }
    }

    // 2. Ward Medical Officer Requisition (`ward_medical_officer_requisitions`)
    if (route === 'wmo-requisition') {
      if (req.method === 'GET') {
        const q = await db.query(
          `SELECT * FROM ward_medical_officer_requisitions ORDER BY updated_at DESC, id DESC LIMIT 500`
        );
        return res.status(200).json(
          q.rows.map((r) => ({
            id: r.id,
            referenceNo: r.reference_no,
            requirementType: r.requirement_type,
            wardName: r.ward_name,
            doctorName: r.doctor_name,
            category: r.category,
            itemsJson: r.items_json,
            items: safeJsonParse(r.items_json, []),
            uploadedFileName: r.uploaded_file_name,
            uploadedFileData: r.uploaded_file_data,
            requirementDate: r.requirement_date,
            isLocked: Boolean(r.is_locked),
            fullPayloadJson: r.full_payload_json,
            status: r.status,
            forwardedToPharmacist: Boolean(r.forwarded_to_pharmacist),
            forwardedAt: r.forwarded_at,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }))
        );
      }

      if (req.method === 'POST') {
        const refNo = String(body.referenceNo || `R.No.Auto/${Date.now()}`).trim();
        const existingQ = await db.query(
          `SELECT * FROM ward_medical_officer_requisitions WHERE reference_no = $1 LIMIT 1`,
          [refNo]
        );
        const existing = existingQ.rows[0] || null;
        const prevStatus = existing ? existing.status : 'None';

        const reqType = String(body.requirementType || existing?.requirement_type || 'Quotation').trim();
        const wardName = String(body.wardName || existing?.ward_name || 'General Ward').trim();
        const doctorName = String(body.doctorName || existing?.doctor_name || 'Ward Medical Officer').trim();
        const category = String(body.category || existing?.category || 'Medicine Procurement').trim();
        const incomingItemsJson =
          typeof body.items === 'string' ? body.items : JSON.stringify(body.items || []);
        const itemsJson =
          incomingItemsJson && incomingItemsJson !== '[]' && incomingItemsJson !== 'null'
            ? incomingItemsJson
            : existing?.items_json || '[]';
        const uploadedFileName =
          body.uploadedFileName !== undefined ? String(body.uploadedFileName) : existing?.uploaded_file_name || '';
        const uploadedFileData =
          body.uploadedFileData !== undefined ? String(body.uploadedFileData) : existing?.uploaded_file_data || '';
        const requirementDate =
          body.requirementDate !== undefined
            ? String(body.requirementDate)
            : existing?.requirement_date || formatNowIstDdMmYyyyTime().slice(0, 10);
        const status = String(body.status || existing?.status || 'SAVED').trim();
        const isLocked =
          body.isLocked !== undefined ? Boolean(body.isLocked) : status !== 'DRAFT';
        const forwarded = Boolean(body.forwardedToPharmacist || existing?.forwarded_to_pharmacist);
        const forwardedAt = forwarded
          ? existing?.forwarded_at || formatNowIstDdMmYyyyTime()
          : existing?.forwarded_at || null;
        const fullPayloadJson =
          body.fullPayload !== undefined
            ? typeof body.fullPayload === 'string'
              ? body.fullPayload
              : JSON.stringify(body.fullPayload)
            : existing?.full_payload_json || null;

        let saved;
        if (existing) {
          const updQ = await db.query(
            `UPDATE ward_medical_officer_requisitions
             SET requirement_type = $2,
                 ward_name = $3,
                 doctor_name = $4,
                 category = $5,
                 items_json = $6,
                 uploaded_file_name = $7,
                 uploaded_file_data = $8,
                 requirement_date = $9,
                 is_locked = $10,
                 full_payload_json = $11,
                 status = $12,
                 forwarded_to_pharmacist = $13,
                 forwarded_at = $14,
                 updated_at = NOW()
             WHERE reference_no = $1
             RETURNING *`,
            [
              refNo,
              reqType,
              wardName,
              doctorName,
              category,
              itemsJson,
              uploadedFileName,
              uploadedFileData,
              requirementDate,
              isLocked,
              fullPayloadJson,
              status,
              forwarded,
              forwardedAt,
            ]
          );
          saved = updQ.rows[0];
        } else {
          const insQ = await db.query(
            `INSERT INTO ward_medical_officer_requisitions
              (reference_no, requirement_type, ward_name, doctor_name, category, items_json,
               uploaded_file_name, uploaded_file_data, requirement_date, is_locked, full_payload_json,
               status, forwarded_to_pharmacist, forwarded_at, created_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW(),NOW())
             RETURNING *`,
            [
              refNo,
              reqType,
              wardName,
              doctorName,
              category,
              itemsJson,
              uploadedFileName,
              uploadedFileData,
              requirementDate,
              isLocked,
              fullPayloadJson,
              status,
              forwarded,
              forwardedAt,
            ]
          );
          saved = insQ.rows[0];
        }

        if (!body.skipAudit) {
          const actType = String(
            body.actionType || body.action || (forwarded ? 'Forward to Chief Pharmacist' : 'Save / Update')
          );
          await appendAuditRecord(db, {
            referenceNo: refNo,
            userName: doctorName,
            userRole: 'Ward Medical Officer',
            actionType: actType,
            previousData: `Status: ${prevStatus}`,
            updatedData: `Ward: ${wardName} | Category: ${category} | Status: ${status}`,
            remarks: String(body.remarks || 'WMO Requisition saved in SQL'),
            status,
          });
        }

        return res.status(200).json({
          id: saved.id,
          referenceNo: saved.reference_no,
          status: saved.status,
          forwardedToPharmacist: Boolean(saved.forwarded_to_pharmacist),
          savedAt: formatNowIstDdMmYyyyTime(),
        });
      }
    }

    // 3. Ward Medical Officer Name Update (`wmo-doctor-name`)
    if (route === 'wmo-doctor-name' && req.method === 'POST') {
      const refNo = String(body.referenceNo || 'WMO-PROFILE').trim();
      const wardName = String(body.wardName || 'General Ward').trim();
      const previousDoctorName = String(body.previousDoctorName || 'None').trim();
      const newDoctorName = String(body.doctorName || 'Ward Medical Officer').trim();

      await db.query(
        `UPDATE ward_medical_officer_requisitions SET doctor_name = $2, updated_at = NOW() WHERE reference_no = $1`,
        [refNo, newDoctorName]
      );
      await db.query(
        `UPDATE etender_requirements SET doctor_name = $2, updated_at = NOW() WHERE original_requirement_ref_no = $1 OR requirement_id = $1`,
        [refNo, newDoctorName]
      );

      await appendAuditRecord(db, {
        referenceNo: refNo,
        userName: newDoctorName,
        userRole: 'Ward Medical Officer',
        actionType: 'Ward Medical Officer Name Update',
        previousData: `Doctor Name: ${previousDoctorName} (Ward: ${wardName})`,
        updatedData: `Doctor Name: ${newDoctorName} (Ward: ${wardName})`,
        remarks: `Ward Medical Officer Name updated and saved in SQL database for ${wardName}`,
        status: 'Updated & Saved',
      });

      return res.status(200).json({
        success: true,
        referenceNo: refNo,
        wardName,
        doctorName: newDoctorName,
        updatedAt: formatNowIstDdMmYyyyTime(),
      });
    }

    // 3b. WMO Custom Metadata (`wmo-metadata`: Custom Wards ("Other"), Category/Requirement Titles, Custom Units)
    if (route === 'wmo-metadata') {
      if (req.method === 'GET') {
        const q = await db.query(`SELECT meta_key, meta_value_json, updated_by, updated_at FROM wmo_custom_metadata`);
        const result = {
          customWards: [],
          customCategories: null,
          customUnits: [],
        };
        for (const r of q.rows) {
          const parsed = safeJsonParse(r.meta_value_json, null);
          if (r.meta_key === 'customWards' && Array.isArray(parsed)) {
            result.customWards = parsed;
          } else if (r.meta_key === 'customCategories' && Array.isArray(parsed)) {
            result.customCategories = parsed;
          } else if (r.meta_key === 'customUnits' && Array.isArray(parsed)) {
            result.customUnits = parsed;
          } else if (r.meta_key) {
            result[r.meta_key] = parsed;
          }
        }
        return res.status(200).json(result);
      }

      if (req.method === 'POST') {
        const metaKey = String(body.metaKey || 'customMetadata').trim();
        const metaValueJson =
          typeof body.metaValue === 'string' ? body.metaValue : JSON.stringify(body.metaValue ?? []);
        const userName = String(body.userName || 'Ward Medical Officer').trim();
        const userRole = String(body.userRole || 'Ward Medical Officer').trim();
        const referenceNo = String(body.referenceNo || 'WMO-MASTER').trim();

        await db.query(
          `INSERT INTO wmo_custom_metadata (meta_key, meta_value_json, updated_by, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (meta_key) DO UPDATE
           SET meta_value_json = EXCLUDED.meta_value_json,
               updated_by = EXCLUDED.updated_by,
               updated_at = NOW()`,
          [metaKey, metaValueJson, userName]
        );

        if (!body.skipAudit) {
          await appendAuditRecord(db, {
            referenceNo,
            userName,
            userRole,
            actionType: body.actionType || body.action || `Metadata Update (${metaKey})`,
            previousData: body.previousData || 'Previous List',
            updatedData: body.updatedData || metaValueJson,
            remarks: body.remarks || `Saved ${metaKey} permanently in SQL database`,
            status: body.status || 'Saved in SQL',
          });
        }

        return res.status(200).json({
          success: true,
          metaKey,
          metaValue: safeJsonParse(metaValueJson, []),
          savedAt: formatNowIstDdMmYyyyTime(),
        });
      }
    }

    // 4. E-Tender Requirements (`etender_requirements`)
    if (route === 'etender-requirements') {
      if (req.method === 'GET') {
        const q = await db.query(
          `SELECT * FROM etender_requirements ORDER BY updated_at DESC, id DESC LIMIT 500`
        );
        return res.status(200).json(q.rows.map(formatRequirementRow));
      }

      if (req.method === 'POST') {
        const reqId = String(body.requirementId || `tnd-${Date.now()}`).trim();
        const origRef = String(body.originalRequirementRefNo || reqId).trim();
        const existingQ = await db.query(
          `SELECT * FROM etender_requirements WHERE requirement_id = $1 OR original_requirement_ref_no = $2 LIMIT 1`,
          [reqId, origRef]
        );
        const existing = existingQ.rows[0] || null;

        const wardName = String(body.wardName || existing?.ward_name || 'General Ward').trim();
        const doctorName = String(body.doctorName || existing?.doctor_name || 'Duty Medical Officer').trim();
        const category = String(body.category || existing?.category || 'Medicine Procurement').trim();
        const incomingItemsStr =
          typeof body.items === 'string' ? body.items : JSON.stringify(body.items || []);
        const itemDetailsJson =
          incomingItemsStr && incomingItemsStr !== '[]' && incomingItemsStr !== 'null'
            ? incomingItemsStr
            : existing?.item_details_json || '[]';

        const incomingDocsStr =
          typeof body.documents === 'string' ? body.documents : JSON.stringify(body.documents || {});
        const attachedDocumentsJson =
          incomingDocsStr && incomingDocsStr !== '{}' && incomingDocsStr !== 'null'
            ? incomingDocsStr
            : existing?.attached_documents_json || '{}';

        const docsObj = safeJsonParse(attachedDocumentsJson, {});
        const cpForwarded =
          body.chiefPharmacistForwarded !== undefined
            ? Boolean(body.chiefPharmacistForwarded)
            : Boolean(existing?.chief_pharmacist_forwarded);
        const workflowStatus =
          docsObj?.workflowStatus ||
          (cpForwarded ? 'ASSISTANT_PENDING' : existing?.workflow_status || 'WARD_PENDING');
        const isLocked = Boolean(docsObj?.isLocked || docsObj?.isWmoLocked || existing?.is_locked);

        let saved;
        if (existing) {
          const updQ = await db.query(
            `UPDATE etender_requirements
             SET original_requirement_ref_no = $2,
                 ward_name = $3,
                 doctor_name = $4,
                 category = $5,
                 item_details_json = $6,
                 attached_documents_json = $7,
                 chief_pharmacist_forwarded = $8,
                 workflow_status = $9,
                 is_locked = $10,
                 updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [
              existing.id,
              origRef,
              wardName,
              doctorName,
              category,
              itemDetailsJson,
              attachedDocumentsJson,
              cpForwarded,
              workflowStatus,
              isLocked,
            ]
          );
          saved = updQ.rows[0];
        } else {
          const insQ = await db.query(
            `INSERT INTO etender_requirements
              (requirement_id, original_requirement_ref_no, ward_name, doctor_name, category,
               item_details_json, attached_documents_json, chief_pharmacist_forwarded, workflow_status, is_locked, created_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW(),NOW())
             RETURNING *`,
            [
              reqId,
              origRef,
              wardName,
              doctorName,
              category,
              itemDetailsJson,
              attachedDocumentsJson,
              cpForwarded,
              workflowStatus,
              isLocked,
            ]
          );
          saved = insQ.rows[0];
        }

        return res.status(200).json(formatRequirementRow(saved));
      }
    }

    // 5. Workflow Transition & Forward to Assistant
    if ((route === 'workflow-transition' || route === 'forward-to-assistant') && req.method === 'POST') {
      const reqId = String(req.query?.id || body.requirementId || '').trim();
      const origRef = String(body.originalRequirementRefNo || reqId).trim();
      const targetStage =
        route === 'forward-to-assistant'
          ? 'ASSISTANT_PENDING'
          : String(body.targetStage || 'PHARMACIST_PENDING').trim();

      const existingQ = await db.query(
        `SELECT * FROM etender_requirements WHERE requirement_id = $1 OR original_requirement_ref_no = $2 LIMIT 1`,
        [reqId, origRef]
      );
      const existing = existingQ.rows[0] || null;
      if (existing) {
        const cpForwarded =
          targetStage === 'ASSISTANT_PENDING' ||
          targetStage === 'QUOTATION_CALL' ||
          targetStage === 'SUPERINTENDENT_PENDING' ||
          targetStage === 'JAO_PENDING' ||
          targetStage === 'APPROVED' ||
          Boolean(existing.chief_pharmacist_forwarded);
        await db.query(
          `UPDATE etender_requirements
           SET workflow_status = $2,
               chief_pharmacist_forwarded = $3,
               pharmacist_recommendation = COALESCE($4, pharmacist_recommendation),
               updated_at = NOW()
           WHERE id = $1`,
          [existing.id, targetStage, cpForwarded, body.remarks || body.pharmacistRecommendation || null]
        );
      }
      return res.status(200).json({ success: true, requirementId: reqId, workflowStatus: targetStage });
    }

    // 6. Chief Pharmacist Verification / Tender Assistant File / Reject-Delete Reference
    if (route === 'cp-verification' && req.method === 'POST') {
      const refNo = String(body.referenceNo || 'N/A').trim();
      await appendAuditRecord(db, {
        referenceNo: refNo,
        userName: body.verifiedBy || 'Chief Pharmacist',
        userRole: 'Chief Pharmacist',
        actionType: body.action || 'Approval / Rejection / Return',
        previousData: 'Status: PENDING_PHARMACIST',
        updatedData: `Status: ${body.verificationStatus || 'VERIFIED_AND_FORWARDED'}`,
        remarks: body.recommendation || 'Verified by Chief Pharmacist',
        status: body.verificationStatus || 'VERIFIED_AND_FORWARDED',
      });
      return res.status(200).json({ success: true, referenceNo: refNo });
    }

    if (route === 'ta-file' && req.method === 'POST') {
      const refNo = String(body.referenceNo || 'N/A').trim();
      await appendAuditRecord(db, {
        referenceNo: refNo,
        userName: body.userName || 'Tender Assistant',
        userRole: body.userRole || 'Tender Assistant',
        actionType: body.action || 'Status Changes',
        previousData: 'Previous Stage',
        updatedData: `Workflow Stage: ${body.workflowStage || 'ASSISTANT_PROCESSING'}`,
        remarks: body.remarks || 'Updated by Tender Assistant',
        status: body.workflowStage || 'Updated',
      });
      return res.status(200).json({ success: true, referenceNo: refNo });
    }

    if (route === 'reject-delete-reference' && req.method === 'POST') {
      const refNo = String(body.referenceNo || '').trim();
      const actionLabel = String(body.actionType || 'Rejected & Deleted').trim();
      await db.query(
        `UPDATE ward_medical_officer_requisitions SET status = 'REJECTED_DELETED', updated_at = NOW() WHERE reference_no = $1`,
        [refNo]
      );
      await appendAuditRecord(db, {
        referenceNo: refNo,
        userName: body.userName || 'Authorised Officer',
        userRole: body.userRole || 'Ward Medical Officer',
        actionType: actionLabel,
        previousData: body.previousData || 'Active Record',
        updatedData: `Status: REJECTED_DELETED (${actionLabel})`,
        remarks: body.remarks || `${actionLabel} from Quotation Register`,
        status: 'Rejected / Deleted',
      });
      return res.status(200).json({ success: true, referenceNo: refNo, status: 'REJECTED_DELETED' });
    }

    return res.status(404).json({ error: `Unknown route: ${route}` });
  } catch (err) {
    console.error('tenders-sql error:', err);
    return res.status(500).json({ error: err.message || 'Database error' });
  }
}
