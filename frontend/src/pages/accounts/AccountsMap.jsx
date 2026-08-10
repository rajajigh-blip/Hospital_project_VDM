import React from 'react';
import './AccountsMap.css';
import { 
  Users, Shield, Book, Landmark, FolderOpen, CreditCard, ScrollText, GitCommit, UserPlus, FileBox,
  FileText, Briefcase, Activity, Syringe, GraduationCap, Building2, Ticket, CheckSquare, Settings, Lock,
  ArrowDown, ArrowUp, Edit3, ClipboardList, BookOpen, BarChart2, FileDigit, CalendarDays, CalendarRange
} from 'lucide-react';

const AccountsMap = ({ setActiveTab }) => {
  return (
    <div className="accounts-map-container">
      <div className="map-header">
        <h1>அரசு மருத்துவமனை கணக்கு பராமரிப்பு மென்பொருள் - PLAN MAP</h1>
        <p className="map-subtitle">முக்கிய நோக்கம் : அனைத்து வரவு, செலவு, வங்கி, Due Sheet, Cash Book, Closing, Reports ஆகியவற்றை ஒருங்கிணைத்து பராமரித்தல்</p>
      </div>
      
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
              <button className="ledger-card" onClick={() => setActiveTab('UDPR')}>
                <div className="card-no">1</div>
                <div className="card-title">UDPR</div>
                <FileText size={24} className="icon-blue" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('PA GEN')}>
                <div className="card-no bg-orange">2</div>
                <div className="card-title">PA GEN</div>
                <FileText size={24} className="icon-orange" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Blood Bank')}>
                <div className="card-no bg-green">3</div>
                <div className="card-title">Blood Bank</div>
                <Activity size={24} className="icon-green" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Training Fee')}>
                <div className="card-no bg-purple">4</div>
                <div className="card-title">Training Fee<br/><small>(Pharmacist / Staff Nurse)</small></div>
                <Users size={24} className="icon-purple" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Hospital Service')}>
                <div className="card-no bg-red">5</div>
                <div className="card-title">Hospital Service<br/><small>(Lab + Diet + Hospital Service + Medicine)</small></div>
                <Building2 size={24} className="icon-red" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Sale of X-Ray Films + ECG')}>
                <div className="card-no bg-teal">6</div>
                <div className="card-title">Sale of<br/>X-Ray Films<br/>+ ECG</div>
                <Activity size={24} className="icon-teal" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Other Receipts')}>
                <div className="card-no bg-gray">7</div>
                <div className="card-title">Other Receipts<br/><small>(EB + Audit + Action Recovery)</small></div>
                <ScrollText size={24} className="icon-gray" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('Subsidiary Cash Book')}>
                <div className="card-no bg-blue">8</div>
                <div className="card-title">Subsidiary<br/>Cash Book</div>
                <FileText size={24} className="icon-blue" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('HMF Bank')}>
                <div className="card-no bg-green">9</div>
                <div className="card-title">HMF Bank</div>
                <Landmark size={24} className="icon-green" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('PCPNDT Act Bank')}>
                <div className="card-no bg-pink">10</div>
                <div className="card-title">PCPNDT<br/>Act Bank</div>
                <FileBox size={24} className="icon-pink" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('DNB')}>
                <div className="card-no bg-brown">11</div>
                <div className="card-title">DNB</div>
                <GraduationCap size={24} className="icon-brown" />
              </button>
              <button className="ledger-card" onClick={() => setActiveTab('PWS')}>
                <div className="card-no bg-darkblue">12</div>
                <div className="card-title">PWS</div>
                <Users size={24} className="icon-darkblue" />
              </button>
            </div>
            <div className="ledger-fields-banner">
              <strong>ஒவ்வொரு Ledger-இலும் கீழ்கண்ட புலங்கள் கட்டாயம்</strong>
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
                <div key={t} className="abstract-box">{t}</div>
              ))}
            </div>
          </div>

          <div className="center-bottom-row">
            <div className="module-group cash-module">
              <div className="group-header bg-green">3. CASH MODULE</div>
              <div className="group-body">
                <ul>
                  <li>• Daily Cash Book</li>
                  <li>• Cash Receipts</li>
                  <li>• Cash Payments</li>
                  <li>• Cash Closing</li>
                </ul>
              </div>
            </div>
            <div className="module-group bank-module">
              <div className="group-header bg-blue">4. GENERAL BANK MODULE</div>
              <div className="group-body bank-body">
                <Landmark size={48} className="bank-icon" />
                <ul>
                  <li>• பொதுவங்கி கணக்கில் இருக்க வேண்டிய தொகை கணக்கீடு</li>
                  <li>• Automatic Calculation</li>
                </ul>
              </div>
            </div>
            <div className="module-group due-sheet-module">
              <div className="group-header bg-purple">5. DUE SHEET MODULE</div>
              <div className="group-body due-sheet-body">
                <div className="due-sheet-tables">
                  <div className="due-input-col">
                    <strong>INPUT - 1 (Expenditure)</strong>
                    <table>
                      <thead><tr><th>Sl.No.</th><th>Date</th><th>Details</th><th>Cheque No.</th><th>Cheque Date</th><th>Expenditure Amount</th></tr></thead>
                    </table>
                  </div>
                  <div className="due-input-col">
                    <strong>INPUT - 2 (Adjustment)</strong>
                    <table>
                      <thead><tr><th>Date</th><th>Details</th><th>Received Amount</th></tr></thead>
                    </table>
                  </div>
                </div>
                <div className="due-report">
                  <strong>REPORT</strong>
                  <table>
                    <thead><tr><th>Sl.No.</th><th>Date</th><th>Details</th><th>Cheque No.</th><th>Cheque Date</th><th>Expenditure Amount</th><th>Adjusted Bill Details</th><th>Adjusted Amount</th><th>Balance</th></tr></thead>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div className="center-footer-row">
            <div className="module-group closing-modules">
              <div className="group-header bg-darkblue">6. CLOSING MODULES</div>
              <div className="group-body closing-body">
                <button className="closing-btn" onClick={() => setActiveTab('Day Closing')}>Day Closing<br/><small>தினசரி Closing</small></button>
                <button className="closing-btn" onClick={() => setActiveTab('Month Closing')}>Month Closing<br/><small>மாத இறுதி Closing</small></button>
                <button className="closing-btn" onClick={() => setActiveTab('Year Closing')}>Year Closing<br/><small>ஆண்டு இறுதி Closing</small></button>
              </div>
            </div>
            <div className="module-group system-security">
              <div className="group-header bg-darkgray">7. SYSTEM & SECURITY</div>
              <div className="group-body security-body">
                <Lock size={32} />
                <ul>
                  <li>• Backup & Restore</li>
                  <li>• Audit Log (Edit / Delete Logs)</li>
                  <li>• Data Security</li>
                  <li>• User Activity Log</li>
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
              <button className="map-btn"><ArrowDown className="icon-green" size={16}/> 1. Receipt Entry</button>
              <button className="map-btn"><ArrowUp className="icon-red" size={16}/> 2. Payment Entry</button>
              <button className="map-btn" onClick={() => setActiveTab('Ledger Entry')}><Edit3 size={16}/> 3. Journal Entry</button>
              <button className="map-btn"><Landmark size={16}/> 4. Bank Entry (Deposit/Withdraw)</button>
              <button className="map-btn" onClick={() => setActiveTab('Due Sheet')}><ClipboardList size={16}/> 5. Due Sheet Entry</button>
              <button className="map-btn"><CheckSquare size={16}/> 6. Due Sheet Adjustment</button>
              <button className="map-btn"><CreditCard size={16}/> 7. Cheque Management</button>
              <button className="map-btn"><BookOpen size={16}/> 8. Opening Balance Entry</button>
            </div>
          </div>

          <div className="module-group reports-module">
            <div className="group-header bg-teal">C. REPORTS MODULE</div>
            <div className="group-body">
              <button className="map-btn"><BarChart2 size={16}/> 1. Ledger Reports</button>
              <button className="map-btn"><FileText size={16}/> 2. Cash Book Report</button>
              <button className="map-btn"><Book size={16}/> 3. Bank Book Report</button>
              <button className="map-btn"><ClipboardList size={16}/> 4. Due Sheet Report</button>
              <button className="map-btn" onClick={() => setActiveTab('Daily Abstract')}><FileDigit size={16}/> 5. Daily Abstract</button>
              <button className="map-btn" onClick={() => setActiveTab('Month Closing')}><CalendarDays size={16}/> 6. Monthly Abstract</button>
              <button className="map-btn" onClick={() => setActiveTab('Year Closing')}><CalendarRange size={16}/> 7. Yearly Abstract</button>
              <button className="map-btn"><BookOpen size={16}/> 8. Trial Balance</button>
              <button className="map-btn"><Activity size={16}/> 9. Income & Expenditure</button>
              <button className="map-btn"><Shield size={16}/> 10. Audit Reports</button>
              <button className="map-btn"><Settings size={16}/> 11. Custom Reports</button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AccountsMap;
