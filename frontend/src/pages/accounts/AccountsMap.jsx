import React, { useState, useEffect } from 'react';
import './AccountsMap.css';
import { 
  Users, Shield, Book, Landmark, FolderOpen, CreditCard, ScrollText, GitCommit, UserPlus, FileBox,
  FileText, Briefcase, Activity, Syringe, GraduationCap, Building2, Ticket, CheckSquare, Settings, Lock,
  ArrowDown, ArrowUp, Edit3, ClipboardList, BookOpen, BarChart2, FileDigit, CalendarDays, CalendarRange,
  Wallet, HeartPulse, CheckCircle2, ArrowRight, ArrowDownRight, Layers, ArrowLeft, Database, Check, ExternalLink
} from 'lucide-react';
import { GHVDM_CASH_FLOW_STORAGE_KEY } from './CashBalanceTallyDashboard';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const INPUT_FORMS_MAPPING = [
  {
    id: 'CASH',
    title: '1. Cash Entry Form (ரொக்க உள்ளீட்டுப் படிவம்)',
    totalFields: 5,
    themeColor: '#059669',
    badge: '5 Fields',
    description: 'Used for physical cash receipts and direct cash disbursements across hospital account heads.',
    fields: [
      { no: 1, name: 'Date', type: 'Date Picker', validation: 'Strict ISO Date (YYYY-MM-DD)', dbField: 'transactionDate', ledgerCol: 'Date', impact: 'Recorded in Daily Cash Book date column' },
      { no: 2, name: 'Head / Account Head', type: 'Select Dropdown', validation: 'Hospital Account Heads (UDPR, PA GEN, Blood Bank, etc.)', dbField: 'ledger.id / ledgerName', ledgerCol: 'Ledger Name', impact: 'Posts directly under selected Account Head ledger' },
      { no: 3, name: 'Amount (₹)', type: 'Integer Numeric', validation: 'Whole Rupees (No Decimals / 0.26 disallowed, 0 accepted)', dbField: 'receiptAmount / expenditureAmount', ledgerCol: 'Debit (₹) / Credit (₹)', impact: 'Receipt: Increases Cash In-Hand | Payment: Deducts Cash In-Hand' },
      { no: 4, name: 'Paid To / Received From', type: 'Select + Text', validation: 'Direction (Payment/Received) + Party/Person name', dbField: 'payee / particulars prefix', ledgerCol: 'Payee / Particulars', impact: 'Appears in transaction description and vouchers' },
      { no: 5, name: 'Purpose / Particulars', type: 'Text / Textarea', validation: 'Required transaction description / bill reference', dbField: 'details / particulars', ledgerCol: 'Particulars', impact: 'Saved to Ledger Cash Book audit trail' }
    ],
    summary: 'Save Action: Auto-generates CR-XXXXXX voucher → Posts to Ledger Cash Book → Updates Cash Balance & Total Receipts/Payments.'
  },
  {
    id: 'CHEQUE',
    title: '2. Cheque Entry Form (காசோலை உள்ளீட்டுப் படிவம்)',
    totalFields: 11,
    themeColor: '#2563eb',
    badge: '11 Fields',
    description: 'Used for cheque disbursements and bank receipts linked with SBI General Account and other bank accounts.',
    fields: [
      { no: 1, name: 'Date', type: 'Date Picker', validation: 'Strict Date (YYYY-MM-DD)', dbField: 'transactionDate', ledgerCol: 'Date', impact: 'Posting date in Cheque Register & Ledger' },
      { no: 2, name: 'Cheque No.', type: 'Text Input', validation: 'Required Cheque Number (e.g. 001245, 582104)', dbField: 'chequeNo', ledgerCol: 'Cheque No.', impact: 'Primary Cheque identifier for Bank Reconciliation' },
      { no: 3, name: 'Head / Account Head', type: 'Select Dropdown', validation: 'Hospital Account Heads (UDPR, PA GEN, etc.)', dbField: 'ledger.id / ledgerName', ledgerCol: 'Ledger Name', impact: 'Allocates expense to specific Ledger Head' },
      { no: 4, name: 'Drawing / Issuing Officer', type: 'Text Input', validation: 'Officer title (Default: Medical Superintendent / Issuing Officer)', dbField: 'drawingOfficer', ledgerCol: 'Department / Officer', impact: 'Authorizing officer recorded on voucher' },
      { no: 5, name: 'Amount (₹)', type: 'Integer Numeric', validation: 'Whole Rupees (No Decimals / 0.26 disallowed, 0 accepted)', dbField: 'expenditureAmount / receiptAmount', ledgerCol: 'Debit (₹) / Credit (₹)', impact: 'Deducts from General Account Bank Balance (SBI)' },
      { no: 6, name: 'Payee', type: 'Text Input', validation: 'Payee / Vendor / Organization name', dbField: 'payee', ledgerCol: 'Payee / Particulars', impact: 'Party in whose name cheque is issued' },
      { no: 7, name: 'Account / Cheque Details', type: 'Text Input', validation: 'Bank Account / Treasury Code (e.g. 0401)', dbField: 'accountDetails / remarks', ledgerCol: 'Reference No.', impact: 'Treasury & internal accounting reference' },
      { no: 8, name: 'Date (Cheque Date)', type: 'Date Picker', validation: 'Valid Cheque / Clearing Date', dbField: 'chequeDate', ledgerCol: 'Cheque Date', impact: 'Date written on the physical cheque' },
      { no: 9, name: 'Bank Details', type: 'Select Dropdown', validation: 'SBI General Account / Canara / Indian Bank', dbField: 'bankDetails', ledgerCol: 'Bank Account', impact: 'Specific bank account from which funds disburse' },
      { no: 10, name: 'Payment Details', type: 'Select Dropdown', validation: 'Payment (Out) or Receipt (In)', dbField: 'paymentDetails', ledgerCol: 'Type (Payment/Receipt)', impact: 'Debit/Credit classification in Bank Book' },
      { no: 11, name: 'Purpose', type: 'Text / Textarea', validation: 'Purpose / Invoice number / Detailed reason', dbField: 'details / particulars', ledgerCol: 'Particulars / Narration', impact: 'Audit trail and transaction history' }
    ],
    summary: 'Save Action: Auto-generates CHQ-XXXXXX voucher → Posts to Ledger Cash Book → Updates General Bank Balance & Expenditure.'
  },
  {
    id: 'DEPOSIT',
    title: '3. General Bank Deposit Form (பொது வங்கி டெபாசிட் படிவம்)',
    totalFields: 4,
    themeColor: '#0f766e',
    badge: '4 Fields',
    description: 'Used for Contra transfers: depositing physical currency from Office Locker Cash into General Bank Account (SBI).',
    fields: [
      { no: 1, name: 'Deposit Amount (₹)', type: 'Integer Numeric', validation: 'Whole Rupees (Cannot exceed Cash In-Hand)', dbField: 'depositAmount', ledgerCol: 'Contra Transfer (₹)', impact: 'Deducts Cash Balance & Increases General Bank Balance by equal amount' },
      { no: 2, name: 'Bank Account', type: 'Select Dropdown', validation: 'SBI - General Account (A/C: 10923847291)', dbField: 'bankAccount', ledgerCol: 'Bank Name', impact: 'Target Bank Account receiving deposit' },
      { no: 3, name: 'Deposit Date', type: 'Date Picker', validation: 'Deposit date at bank branch', dbField: 'depositDate', ledgerCol: 'Deposit Date', impact: 'Bank deposit date' },
      { no: 4, name: 'Pay-in Slip / Challan No.', type: 'Text Input', validation: 'Bank counterfoil or challan slip number', dbField: 'challanNo', ledgerCol: 'Challan / Slip No.', impact: 'Bank deposit voucher reference' }
    ],
    summary: 'Save Action: Deducts Cash In-Hand → Increases General Bank Balance → Total (Cash + Bank) remains constant. No Due Sheet created.'
  },
  {
    id: 'DUESHEET',
    title: '4. Due Sheet Entry & Settlement Form (ட்யூ ஷீட் செலவு & சரிசெய்தல் படிவம்)',
    totalFields: 4,
    themeColor: '#7e22ce',
    badge: '4 Fields',
    description: 'Used for recording patient emergency welfare expenses, temporary advances, and subsequent voucher adjustments.',
    fields: [
      { no: 1, name: 'Due Sheet No.', type: 'Read-only Key', validation: 'Auto-generated sequence: DS-0001, DS-0002...', dbField: 'dueSheetNo', ledgerCol: 'Due Sheet No.', impact: 'Unique primary tracking key for advance/due' },
      { no: 2, name: 'Date', type: 'Date Picker', validation: 'Transaction date', dbField: 'entryDate', ledgerCol: 'Date', impact: 'Date of disbursement or adjustment' },
      { no: 3, name: 'Particulars / Details', type: 'Text Input', validation: 'Patient emergency welfare / purpose details', dbField: 'particulars', ledgerCol: 'Particulars', impact: 'Reason for temporary advance' },
      { no: 4, name: 'Amount (₹)', type: 'Integer Numeric', validation: 'Advance amount or settlement amount', dbField: 'expenditureAmount / adjustedAmount', ledgerCol: 'Due Amount / Paid Amount', impact: 'Deducts Cash Balance → Tracked in Due Sheet Pending until settled' }
    ],
    summary: 'Save Action: Deducts Cash In-Hand → Creates Due Sheet Register entry → Updates Due Sheet Pending balance.'
  }
];

const AccountsMap = ({ setActiveTab }) => {
  const [cashBalance, setCashBalance] = useState(0.00);
  const [bankBalance, setBankBalance] = useState(0.00);
  const [dueSheetExpenseTotal, setDueSheetExpenseTotal] = useState(0.00);
  const [selectedFormTab, setSelectedFormTab] = useState('CASH');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(GHVDM_CASH_FLOW_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.cashBalance !== undefined) setCashBalance(parsed.cashBalance);
        if (parsed.bankBalance !== undefined) setBankBalance(parsed.bankBalance);
        if (parsed.dueSheetExpenseTotal !== undefined) setDueSheetExpenseTotal(parsed.dueSheetExpenseTotal);
      }
    } catch (e) {}
  }, []);

  const totalCashBank = cashBalance + bankBalance;
  const currentForm = INPUT_FORMS_MAPPING.find(f => f.id === selectedFormTab) || INPUT_FORMS_MAPPING[0];

  return (
    <div className="accounts-map-container">
      {/* Header */}
      <div className="map-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          {setActiveTab && (
            <button 
              className="map-back-btn" 
              onClick={() => setActiveTab('Cash Book')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}
            >
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
          )}
          <div className="map-badge-pill">
            <Layers size={16} color="#0284c7" /> GOVT HOSPITAL VIRUDHACHALAM — ARCHITECTURE & PLAN MAP
          </div>
          {setActiveTab && (
            <button 
              className="map-back-btn" 
              onClick={() => setActiveTab('Tally Dashboard')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
            >
              <Landmark size={16} /> Tally & Cash Balance &rarr;
            </button>
          )}
        </div>

        <h1>அரசு மருத்துவமனை கணக்கு பராமரிப்பு மென்பொருள் — PLAN MAP</h1>
        <p className="map-subtitle">
          முக்கிய நோக்கம் : அனைத்து வரவு, செலவு, வங்கி, Due Sheet, Cash Book, Closing, Reports ஆகியவற்றை ஒருங்கிணைத்து பராமரித்தல்
        </p>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* ★ PROMINENT SECTION: ALL INPUT FORMS COMPLETE FIELD MAPPING TABLE         */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#ffffff',
        borderRadius: '14px',
        border: '2px solid #2563eb',
        padding: '1.5rem',
        marginBottom: '2rem',
        boxShadow: '0 4px 20px rgba(37, 99, 235, 0.09)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '1rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#dbeafe', color: '#1d4ed8', padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '800', letterSpacing: '0.05em', marginBottom: '6px' }}>
              <Database size={14} /> COMPLETE INPUT FORMS ARCHITECTURE &amp; FIELD MAPPING
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: '800', color: '#1e3a8a', margin: '0 0 4px 0' }}>
              அனைத்து இன்புட் படிவங்களின் விரிவான மேப்பிங் (Input Forms to Ledger Cash Book)
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
              படிவங்களின் ஒவ்வொரு புலமும் (Fields) எவ்வாறு டேட்டாபேஸ் மற்றும் Ledger Cash Book உடன் தானாக மேப் ஆகிறது என்பதன் நேரடி வரைபடம்
            </p>
          </div>

          {setActiveTab && (
            <button
              onClick={() => setActiveTab('Tally Dashboard')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                background: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)'
              }}
            >
              <span>+ Open New Entry Modal</span>
              <ExternalLink size={16} />
            </button>
          )}
        </div>

        {/* Form Selector Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '1.25rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '10px' }}>
          {INPUT_FORMS_MAPPING.map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedFormTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '8px',
                border: selectedFormTab === tab.id ? `2px solid ${tab.themeColor}` : '1.5px solid #cbd5e1',
                background: selectedFormTab === tab.id ? `${tab.themeColor}15` : '#ffffff',
                color: selectedFormTab === tab.id ? tab.themeColor : '#475569',
                fontWeight: '800',
                fontSize: '0.88rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <span>{tab.title}</span>
              <span style={{
                background: selectedFormTab === tab.id ? tab.themeColor : '#e2e8f0',
                color: selectedFormTab === tab.id ? '#ffffff' : '#475569',
                fontSize: '0.72rem',
                padding: '2px 8px',
                borderRadius: '12px',
                fontWeight: '700'
              }}>
                {tab.badge}
              </span>
            </button>
          ))}
        </div>

        {/* Selected Form Description */}
        <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', borderLeft: `4px solid ${currentForm.themeColor}`, marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '0.88rem', color: '#334155' }}>
            <strong>நோக்கம்:</strong> {currentForm.description}
          </div>
          <div style={{ fontSize: '0.80rem', fontWeight: '700', color: currentForm.themeColor }}>
            மொத்த கட்டங்கள் (Fields): <strong>{currentForm.totalFields}</strong>
          </div>
        </div>

        {/* Mapping Table */}
        <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem', textAlign: 'left', backgroundColor: '#ffffff' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', color: '#1e293b' }}>
                <th style={{ padding: '10px 12px', width: '50px', textAlign: 'center' }}>No</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Form Field Title (படிவத்தின் தலைப்பு)</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Input Control Type (வகை)</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Validation Rules (கட்டுப்பாடு)</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Database / API Column</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Ledger Cash Book Column</th>
                <th style={{ padding: '10px 12px', fontWeight: '800' }}>Live Balance Impact</th>
              </tr>
            </thead>
            <tbody>
              {currentForm.fields.map((f, idx) => (
                <tr key={f.no} style={{ borderBottom: '1px solid #e2e8f0', background: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: currentForm.themeColor,
                      color: '#ffffff',
                      fontWeight: '800',
                      fontSize: '0.78rem'
                    }}>
                      {f.no}
                    </span>
                  </td>
                  <td style={{ padding: '10px 12px', fontWeight: '700', color: '#0f172a' }}>
                    {f.name}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#475569' }}>
                    <span style={{ background: '#e2e8f0', padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600' }}>
                      {f.type}
                    </span>
                  </td>
                  <td style={{ padding: '10px 12px', color: '#166534', fontWeight: '600', fontSize: '0.80rem' }}>
                    {f.validation}
                  </td>
                  <td style={{ padding: '10px 12px', fontFamily: 'monospace', color: '#0369a1', fontWeight: '700', fontSize: '0.80rem' }}>
                    {f.dbField}
                  </td>
                  <td style={{ padding: '10px 12px', fontWeight: '700', color: '#b91c1c', fontSize: '0.80rem' }}>
                    {f.ledgerCol}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#334155', fontSize: '0.80rem' }}>
                    {f.impact}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Footer */}
        <div style={{ marginTop: '12px', padding: '10px 14px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', fontSize: '0.82rem', color: '#065f46', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} color="#059669" />
          <span><strong>தானியங்கி ஒருங்கிணைப்பு (Automatic Posting):</strong> {currentForm.summary}</span>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* ★ PROMINENT SECTION: சரியான Account Flow (Office Locker / Cash Flow)       */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      <div className="map-office-cash-flow-section">
        <div className="map-cash-flow-header">
          <div className="cash-flow-tag">CORE WORKFLOW ROUTING</div>
          <h2>சரியான Account Flow (Office Locker / Cash Routing)</h2>
          <p>Office Locker/Cash-ன் இரண்டு நேரடி வழிகள்: (1) Due Sheet Expense & (2) General Bank Deposit</p>
        </div>

        <div className="map-flow-box">
          {/* Top Node */}
          <div className="map-node-locker">
            <div className="node-badge">
              <Wallet size={20} />
              <span>OFFICE LOCKER / CASH</span>
            </div>
            <div className="node-cash-val">Available Cash: <strong>{formatINR(cashBalance)}</strong></div>
            <div className="node-caption">Hospital In-Hand Physical Currency</div>
          </div>

          {/* Connector */}
          <div className="map-flow-split-lines">
            <div className="split-line-left"></div>
            <div className="split-line-right"></div>
          </div>

          {/* Two Branches */}
          <div className="map-flow-two-branches">
            
            {/* Route 1 */}
            <div className="map-branch-card card-due-branch">
              <div className="branch-badge badge-due">வழி 1 / ROUTE 1</div>
              <h3>DUE SHEET EXPENSE</h3>
              <div className="branch-ta-title">ட்யூ ஷீட் நேரடிச் செலவு</div>
              
              <div className="branch-target">
                <HeartPulse size={16} color="#dc2626" />
                <span>Patient / Personal Welfare Expense</span>
              </div>

              <div className="branch-rules-list">
                <div className="b-rule success">✅ Cash Balance = <strong>குறையும் (Decreases)</strong></div>
                <div className="b-rule success">✅ Due Sheet Register = <strong>உருவாகும் (Created)</strong></div>
                <div className="b-rule neutral">❌ General Bank Account = <strong>மாற்றமில்லை</strong></div>
                <div className="b-rule neutral">❌ Bank Balance = <strong>மாற்றமில்லை</strong></div>
                <div className="b-rule neutral">❌ Receipt / Income = <strong>மாற்றமில்லை</strong></div>
                <div className="b-rule neutral">❌ Ledger Balance 1–8 = <strong>மாற்றமில்லை</strong></div>
              </div>

              <div className="branch-total-impact impact-due">
                Total Cash + Bank = <strong>குறையும் (Decreases)</strong>
              </div>

              {setActiveTab && (
                <button 
                  className="branch-action-btn btn-due" 
                  onClick={() => setActiveTab('Tally Dashboard')}
                >
                  <HeartPulse size={14} /> Disburse Due Sheet Expense &rarr;
                </button>
              )}
            </div>

            {/* Route 2 */}
            <div className="map-branch-card card-bank-branch">
              <div className="branch-badge badge-bank">வழி 2 / ROUTE 2</div>
              <h3>GENERAL BANK DEPOSIT</h3>
              <div className="branch-ta-title">பொது வங்கியில் செலுத்துதல்</div>

              <div className="branch-target">
                <Landmark size={16} color="#15803d" />
                <span>General Bank Account (SBI Main Branch A/C)</span>
              </div>

              <div className="branch-rules-list">
                <div className="b-rule success">✅ Cash Balance = <strong>குறையும் (Decreases)</strong></div>
                <div className="b-rule success">✅ Bank Balance = <strong>அதிகரிக்கும் (Increases)</strong></div>
                <div className="b-rule neutral">❌ Due Sheet = <strong>உருவாகாது (Not Created)</strong></div>
                <div className="b-rule neutral">❌ Receipt / Income = <strong>மாற்றமில்லை</strong></div>
                <div className="b-rule neutral">❌ Expenditure = <strong>மாற்றமில்லை (Contra Transfer)</strong></div>
                <div className="b-rule neutral">❌ Ledger Balance 1–8 = <strong>மாற்றமில்லை</strong></div>
              </div>

              <div className="branch-total-impact impact-bank">
                Total Cash + Bank = <strong>மாற்றமில்லை (No Change)</strong>
              </div>

              {setActiveTab && (
                <button 
                  className="branch-action-btn btn-bank" 
                  onClick={() => setActiveTab('Tally Dashboard')}
                >
                  <Landmark size={14} /> Deposit to General Bank &rarr;
                </button>
              )}
            </div>

          </div>

          {/* Current Live Figures Footer */}
          <div className="map-live-summary-strip">
            <div>Current Cash: <strong>{formatINR(cashBalance)}</strong></div>
            <div>Bank Balance: <strong>{formatINR(bankBalance)}</strong></div>
            {dueSheetExpenseTotal > 0 && <div>Due Sheet Expense: <strong>{formatINR(dueSheetExpenseTotal)}</strong></div>}
            <div style={{ color: '#0369a1' }}>Total (Cash + Bank): <strong>{formatINR(totalCashBank)}</strong></div>
          </div>
        </div>
      </div>

      {/* Main Grid: Modules & Sections */}
      <div className="map-grid">
        
        {/* Left Column */}
        <div className="map-col-left">
          <div className="module-group master-modules">
            <div className="group-header bg-green">A. MASTER MODULES</div>
            <div className="group-body">
              <button className="map-btn"><Users size={16}/> 1. User Management</button>
              <button className="map-btn"><Shield size={16}/> 2. Role & Permissions</button>
              <button className="map-btn"><Book size={16}/> 3. Ledger Master</button>
              <button className="map-btn"><Landmark size={16}/> 4. Bank Master</button>
              <button className="map-btn"><FolderOpen size={16}/> 5. Account Head Master</button>
              <button className="map-btn"><CreditCard size={16}/> 6. Cheque Book Master</button>
              <button className="map-btn"><ScrollText size={16}/> 7. Receipt Number Series</button>
              <button className="map-btn"><GitCommit size={16}/> 8. Voucher Number Series</button>
              <button className="map-btn"><UserPlus size={16}/> 9. Doctor / Department Master</button>
              <button className="map-btn"><Settings size={16}/> 10. Other Masters</button>
            </div>
          </div>
          
          <div className="flow-direction-box">
            <h4>FLOW DIRECTION</h4>
            <ul>
              <li><span className="arr arr-green">&rarr;</span> Master &rarr; Transactions / Ledgers</li>
              <li><span className="arr arr-blue">&rarr;</span> Ledgers &rarr; Abstract / Summary</li>
              <li><span className="arr arr-red">&rarr;</span> Abstract &rarr; Cash / Bank / Due Sheet</li>
              <li><span className="arr arr-teal">&rarr;</span> Reports &larr; All Modules</li>
              <li><span className="arr arr-gray">&rarr;</span> Security & Closing &rarr; Control</li>
            </ul>
          </div>
        </div>

        {/* Center Column */}
        <div className="map-col-center">
          
          <div className="module-group ledger-modules">
            <div className="group-header bg-blue">1. LEDGER MODULES (தனித்தனி பதிவேடுகள்)</div>
            <div className="group-body grid-ledgers">
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('UDPR')}>
                <div className="card-no">1</div>
                <div className="card-title">UDPR</div>
                <FileText size={24} className="icon-blue" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('PA GEN')}>
                <div className="card-no bg-orange">2</div>
                <div className="card-title">PA GEN</div>
                <FileText size={24} className="icon-orange" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Blood Bank')}>
                <div className="card-no bg-green">3</div>
                <div className="card-title">Blood Bank</div>
                <Activity size={24} className="icon-green" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Training Fee')}>
                <div className="card-no bg-purple">4</div>
                <div className="card-title">Training Fee<br/><small>(Pharmacist / Staff Nurse)</small></div>
                <Users size={24} className="icon-purple" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Hospital Service')}>
                <div className="card-no bg-red">5</div>
                <div className="card-title">Hospital Service<br/><small>(Lab + Diet + Hospital Service + Medicine)</small></div>
                <Building2 size={24} className="icon-red" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Sale of X-Ray Films + ECG')}>
                <div className="card-no bg-teal">6</div>
                <div className="card-title">Sale of<br/>X-Ray Films<br/>+ ECG</div>
                <Activity size={24} className="icon-teal" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Other Receipts')}>
                <div className="card-no bg-gray">7</div>
                <div className="card-title">Other Receipts<br/><small>(EB + Audit + Action Recovery)</small></div>
                <ScrollText size={24} className="icon-gray" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('Subsidiary Cash Book')}>
                <div className="card-no bg-blue">8</div>
                <div className="card-title">Subsidiary<br/>Cash Book</div>
                <FileText size={24} className="icon-blue" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('HMF Bank')}>
                <div className="card-no bg-green">9</div>
                <div className="card-title">HMF Bank</div>
                <Landmark size={24} className="icon-green" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('PCPNDT Act Bank')}>
                <div className="card-no bg-pink">10</div>
                <div className="card-title">PCPNDT<br/>Act Bank</div>
                <FileBox size={24} className="icon-pink" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('DNB')}>
                <div className="card-no bg-brown">11</div>
                <div className="card-title">DNB</div>
                <GraduationCap size={24} className="icon-brown" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab && setActiveTab('PWS')}>
                <div className="card-no bg-darkblue">12</div>
                <div className="card-title">PWS</div>
                <Users size={24} className="icon-darkblue" />
              </button>
            </div>
            <div className="ledger-fields-banner">
              <strong>ஒவ்வொரு Ledger-இலும் கீழ்கண்ட புலங்கள் கட்டாயம்:</strong>
              <div className="ledger-fields-list">
                <span>Date</span>
                <span>Details</span>
                <span>Cheque No.</span>
                <span>Cheque Date</span>
                <span>Opening Balance</span>
                <span>Received</span>
                <span>Grand Total</span>
                <span>Expenditure</span>
                <span>Closing Balance</span>
                <span>Cash</span>
                <span>Bank (Account No.)</span>
              </div>
            </div>
          </div>

          <div className="module-group abstract-module">
            <div className="group-header bg-maroon">2. ABSTRACT / SUMMARY</div>
            <div className="abstract-boxes">
              {['UDPR','PA GEN','Blood Bank','Training Fee','Hospital Service','X-Ray Films + ECG','Other Receipts','Subsidiary Cash Book','HMF Bank','PCPNDT Act Bank','DNB','PWS','TOTAL','Cash','General Bank','Due Sheet','Overall Total'].map(t => (
                <div 
                  key={t} 
                  className="abstract-box"
                  onClick={() => {
                    if (['Cash', 'General Bank', 'Due Sheet', 'TOTAL', 'Overall Total'].includes(t)) {
                      setActiveTab && setActiveTab('Daily Abstract');
                    } else if (setActiveTab) {
                      setActiveTab(t);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                  title={`Click to view ${t}`}
                >
                  {t}
                </div>
              ))}
            </div>
          </div>

          <div className="center-bottom-row">
            <div className="module-group cash-module">
              <div className="group-header bg-green">3. CASH MODULE</div>
              <div className="group-body">
                <ul>
                  <li>• Daily Cash Book</li>
                  <li>• Office Locker Cash</li>
                  <li>• Due Sheet Cash Expenses</li>
                  <li>• Cash Payments & Closing</li>
                </ul>
                {setActiveTab && (
                  <button 
                    className="map-sub-btn" 
                    onClick={() => setActiveTab('Tally Dashboard')}
                    style={{ marginTop: '6px', width: '100%', padding: '4px', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem' }}
                  >
                    Open Cash Management
                  </button>
                )}
              </div>
            </div>

            <div className="module-group bank-module">
              <div className="group-header bg-blue">4. GENERAL BANK MODULE</div>
              <div className="group-body bank-body">
                <Landmark size={36} className="bank-icon" />
                <ul>
                  <li>• பொதுவங்கி கணக்கீடு (SBI Main)</li>
                  <li>• Cash-to-Bank Contra Transfer</li>
                  <li>• Automatic Bank Reconciliation</li>
                </ul>
                {setActiveTab && (
                  <button 
                    className="map-sub-btn" 
                    onClick={() => setActiveTab('General Bank')}
                    style={{ marginTop: '6px', width: '100%', padding: '4px', background: '#dbeafe', color: '#1e40af', border: '1px solid #93c5fd', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem' }}
                  >
                    Open General Bank
                  </button>
                )}
              </div>
            </div>

            <div className="module-group due-sheet-module">
              <div className="group-header bg-purple">5. DUE SHEET MODULE</div>
              <div className="group-body due-sheet-body">
                <ul>
                  <li>• Live Due Sheet Register</li>
                  <li>• Patient / Personal Welfare Record</li>
                  <li>• Temporary Advance & Settlement</li>
                </ul>
                {setActiveTab && (
                  <button 
                    className="map-sub-btn" 
                    onClick={() => setActiveTab('Due Sheet')}
                    style={{ marginTop: '6px', width: '100%', padding: '4px', background: '#f3e8ff', color: '#6b21a8', border: '1px solid #d8b4fe', borderRadius: '4px', cursor: 'pointer', fontWeight: '700', fontSize: '0.75rem' }}
                  >
                    Open Due Sheet Register
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="center-footer-row">
            <div className="module-group closing-modules">
              <div className="group-header bg-darkblue">6. CLOSING MODULES</div>
              <div className="group-body closing-body">
                <button className="closing-btn" onClick={() => setActiveTab && setActiveTab('Day Closing')}>Day Closing<br/><small>தினசரி Closing</small></button>
                <button className="closing-btn" onClick={() => setActiveTab && setActiveTab('Month Closing')}>Month Closing<br/><small>மாத இறுதி Closing</small></button>
                <button className="closing-btn" onClick={() => setActiveTab && setActiveTab('Year Closing')}>Year Closing<br/><small>ஆண்டு இறுதி Closing</small></button>
              </div>
            </div>
            <div className="module-group system-security">
              <div className="group-header bg-darkgray">7. SYSTEM & SECURITY</div>
              <div className="group-body security-body">
                <Lock size={28} />
                <ul>
                  <li>• Backup & Restore</li>
                  <li>• Audit Log (Edit / Delete Logs)</li>
                  <li>• Data Security & Access Protection</li>
                </ul>
              </div>
            </div>
          </div>

        </div>

        {/* Right Column */}
        <div className="map-col-right">
          <div className="module-group transactions-module">
            <div className="group-header bg-brown">B. TRANSACTIONS MODULE</div>
            <div className="group-body">
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Cash Book')}><ArrowDown className="icon-green" size={16}/> 1. Receipt Entry</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Cash Book')}><ArrowUp className="icon-red" size={16}/> 2. Payment Entry</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Ledger Entry')}><Edit3 size={16}/> 3. Journal Entry</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Tally Dashboard')}><Landmark size={16}/> 4. Bank Entry (Deposit/Withdraw)</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Due Sheet')}><ClipboardList size={16}/> 5. Due Sheet Entry</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Due Sheet')}><CheckSquare size={16}/> 6. Due Sheet Adjustment</button>
              <button className="map-btn"><CreditCard size={16}/> 7. Cheque Management</button>
              <button className="map-btn"><BookOpen size={16}/> 8. Opening Balance Entry</button>
            </div>
          </div>

          <div className="module-group reports-module">
            <div className="group-header bg-teal">C. REPORTS MODULE</div>
            <div className="group-body">
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('UDPR')}><BarChart2 size={16}/> 1. Ledger Reports</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Cash Book')}><FileText size={16}/> 2. Cash Book Report</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('General Bank')}><Book size={16}/> 3. Bank Book Report</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Due Sheet')}><ClipboardList size={16}/> 4. Due Sheet Report</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Daily Abstract')}><FileDigit size={16}/> 5. Daily Abstract</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Month Closing')}><CalendarDays size={16}/> 6. Monthly Abstract</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Year Closing')}><CalendarRange size={16}/> 7. Yearly Abstract</button>
              <button className="map-btn" onClick={() => setActiveTab && setActiveTab('Tally Dashboard')}><BookOpen size={16}/> 8. Tally Balance</button>
              <button className="map-btn"><Activity size={16}/> 9. Income & Expenditure</button>
              <button className="map-btn"><Shield size={16}/> 10. Audit Reports</button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AccountsMap;
