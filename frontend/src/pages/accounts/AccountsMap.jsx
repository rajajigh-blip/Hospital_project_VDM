import React, { useState, useEffect } from 'react';
import './AccountsMap.css';
import { 
  Users, Shield, Book, Landmark, FolderOpen, CreditCard, ScrollText, GitCommit, UserPlus, FileBox,
  FileText, Briefcase, Activity, Syringe, GraduationCap, Building2, Ticket, CheckSquare, Settings, Lock,
  ArrowDown, ArrowUp, Edit3, ClipboardList, BookOpen, BarChart2, FileDigit, CalendarDays, CalendarRange,
  Wallet, HeartPulse, CheckCircle2, ArrowRight, ArrowDownRight, Layers, ArrowLeft
} from 'lucide-react';
import { GHVDM_CASH_FLOW_STORAGE_KEY } from './CashBalanceTallyDashboard';

const formatINR = (val) => {
  const num = Number(val) || 0;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const AccountsMap = ({ setActiveTab }) => {
  const [cashBalance, setCashBalance] = useState(50000.00);
  const [bankBalance, setBankBalance] = useState(1613263.04);
  const [dueSheetExpenseTotal, setDueSheetExpenseTotal] = useState(0.00);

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
