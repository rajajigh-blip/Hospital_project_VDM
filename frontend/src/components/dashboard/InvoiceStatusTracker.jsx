import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, CheckCircle2, AlertCircle, Building2, Calendar, FileText, ArrowRight, X, Clock, Layers } from 'lucide-react';
import { formatDateDisplay } from './ReceivedBillsSection';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

/**
 * Stage mapping helper: Maps any raw status / stage / target into official hospital dashboard names
 */
export const resolveHospitalDashboardInfo = (bill) => {
  if (!bill) {
    return {
      currentDashboard: 'Unknown Dashboard',
      currentLevel: 'Unknown Level',
      currentStatus: 'Unknown Status',
      receivedDate: '—',
      route: '—'
    };
  }

  const billStatus = String(bill.billStatus || bill.status || '').toUpperCase().trim();
  const currentStage = String(bill.currentStage || bill.currentStageTable || '').toUpperCase().trim();
  const targetOfficer = String(bill.targetOfficer || bill.targetStockOfficer || bill.billForwardTo || '').toUpperCase().trim();
  const sourceAssistant = String(bill.sourceAssistant || bill.assistantTypeSource || '').toUpperCase().trim();
  const pendingPaid = String(bill.pendingPaid || '').toUpperCase().trim();

  // 1. RIE / Final Paid
  if (billStatus === 'FINAL_PAID' || billStatus === 'PAID_CLOSED' || pendingPaid === 'PAID' || bill.paidDate) {
    return {
      currentDashboard: 'RIE Dashboard (Record Issue / Entry)',
      currentLevel: 'Record Issue / Entry (RIE)',
      currentStatus: 'Final Paid / Completed',
      receivedDate: formatDateDisplay(bill.paidDate || bill.updatedAt || bill.receivedDate),
      route: 'Route 1 (Admin Workflow) & Route 2 (BSO Final Paid)'
    };
  }

  // 2. JAO (Approver)
  if (currentStage === 'JAO' || currentStage.includes('JAO') || billStatus.includes('JAO') || billStatus === 'FORWARDED_TO_JAO') {
    return {
      currentDashboard: 'JAO Dashboard',
      currentLevel: 'Junior Accounts Officer (JAO)',
      currentStatus: 'Pending for Approval (JAO)',
      receivedDate: formatDateDisplay(bill.updatedAt || bill.forwardedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 3. Superintendent (OS - Verifier)
  if (
    currentStage === 'SUPERINTENDENT' || currentStage === 'OS' || currentStage === 'VERIFIER' ||
    billStatus.includes('OS') || billStatus.includes('SUPERINTENDENT') || billStatus === 'FORWARDED_TO_DISTRIBUTE'
  ) {
    return {
      currentDashboard: 'Superintendent Dashboard',
      currentLevel: 'Superintendent (OS)',
      currentStatus: 'Pending for Verification (OS)',
      receivedDate: formatDateDisplay(bill.forwardedAt || bill.updatedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 4. Bill Section 1 (B1 / A1)
  if (currentStage === 'A1' || currentStage === 'B1' || sourceAssistant === 'A1' || sourceAssistant === 'B1') {
    return {
      currentDashboard: 'Bill Section 1 Dashboard',
      currentLevel: 'Bill Section 1 (B1)',
      currentStatus: 'Pending at Bill Section 1',
      receivedDate: formatDateDisplay(bill.b1ReceivedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 5. Bill Section 2 (B2 / A2)
  if (currentStage === 'A2' || currentStage === 'B2' || sourceAssistant === 'A2' || sourceAssistant === 'B2') {
    return {
      currentDashboard: 'Bill Section 2 Dashboard',
      currentLevel: 'Bill Section 2 (B2)',
      currentStatus: 'Pending at Bill Section 2',
      receivedDate: formatDateDisplay(bill.b2ReceivedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 6. Bill Section 3 (B3 / A3)
  if (currentStage === 'A3' || currentStage === 'B3' || sourceAssistant === 'A3' || sourceAssistant === 'B3') {
    return {
      currentDashboard: 'Bill Section 3 Dashboard',
      currentLevel: 'Bill Section 3 (B3)',
      currentStatus: 'Pending at Bill Section 3',
      receivedDate: formatDateDisplay(bill.b3ReceivedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 7. Bill Section CMCHIS (A4 / CMCHIS)
  if (currentStage === 'A4' || currentStage === 'CMCHIS' || sourceAssistant === 'A4' || sourceAssistant === 'CMCHIS') {
    return {
      currentDashboard: 'Bill Section CMCHIS Dashboard',
      currentLevel: 'Bill Section CMCHIS (A4)',
      currentStatus: 'Pending at Bill Section CMCHIS',
      receivedDate: formatDateDisplay(bill.cmchisReceivedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 8. Record Clerk (RC)
  if (currentStage === 'RC' || currentStage === 'RECORD_CLERK' || sourceAssistant === 'RC' || billStatus.includes('RC')) {
    return {
      currentDashboard: 'Record Clerk Dashboard',
      currentLevel: 'Record Clerk (RC)',
      currentStatus: 'Pending at Record Clerk',
      receivedDate: formatDateDisplay(bill.recordClerkReceivedAt || bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 9. Stock Officer 1 to 5
  if (currentStage === 'STOCK_OFFICER' || targetOfficer.includes('SO') || targetOfficer.includes('STOCK')) {
    let num = '1';
    const match = targetOfficer.match(/\d+/);
    if (match) num = match[0];
    const recDate = bill[`stock${num}ReceivedAt`] || bill.stockReceivedAt || bill.receivedDate;
    return {
      currentDashboard: `Stock Officer ${num} Dashboard`,
      currentLevel: `Stock Officer ${num} (SO-${num})`,
      currentStatus: `Pending at Stock Officer ${num}`,
      receivedDate: formatDateDisplay(recDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  // 10. Route 2: Bill Section Officer (BSO)
  if (currentStage === 'BSO' || currentStage.includes('BILL_SECTION')) {
    return {
      currentDashboard: 'Bill Section Officer Dashboard (Route-2)',
      currentLevel: 'Bill Section Officer (BSO)',
      currentStatus: billStatus === 'FINAL PAID' ? 'Final Paid' : 'Pending in Route-2',
      receivedDate: formatDateDisplay(bill.billSectionOfficerReceivedAt || bill.receivedDate),
      route: 'Route 2 (Bill Section Officer)'
    };
  }

  // 11. Billing Entry / Registering
  if (currentStage === 'REGISTERING' || currentStage === 'BILLING_ENTRY' || billStatus === 'REGISTERING' || billStatus === 'PENDING') {
    return {
      currentDashboard: 'Billing Entry Dashboard',
      currentLevel: 'Billing Entry',
      currentStatus: 'Registered / Waiting to Forward',
      receivedDate: formatDateDisplay(bill.receivedDate || bill.createdAt),
      route: 'Route 1 & Route 2 Forwarding Pending'
    };
  }

  // Default fallback based on targetOfficer
  if (targetOfficer) {
    const num = (targetOfficer.match(/\d+/) || ['1'])[0];
    return {
      currentDashboard: `Stock Officer ${num} Dashboard`,
      currentLevel: `Stock Officer ${num} (SO-${num})`,
      currentStatus: 'Pending at Stock Officer',
      receivedDate: formatDateDisplay(bill.receivedDate),
      route: 'Route 1 (Stock / Admin Workflow)'
    };
  }

  return {
    currentDashboard: 'Stock Officer 1 Dashboard',
    currentLevel: 'Stock Officer 1 (SO-1)',
    currentStatus: 'Pending at Stock Officer 1',
    receivedDate: formatDateDisplay(bill.receivedDate),
    route: 'Route 1 (Stock / Admin Workflow)'
  };
};

/**
 * Clean string for comparison
 */
const cleanString = (val) => String(val || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

export default function InvoiceStatusTracker({
  initialSearchQuery = '',
  onClose = null,
  isEmbedded = false
}) {
  const [searchTerm, setSearchTerm] = useState(initialSearchQuery || '');
  const [debouncedTerm, setDebouncedTerm] = useState(initialSearchQuery || '');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Sync with prop if it changes
  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery !== null) {
      setSearchTerm(initialSearchQuery);
      setDebouncedTerm(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTerm(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const performSearch = useCallback(async (query) => {
    if (!query || query.trim().length === 0) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    setLoading(true);
    setHasSearched(true);
    const qClean = cleanString(query);

    try {
      // 1. Try dedicated backend endpoint
      const response = await fetch(`${API_BASE_URL}/api/bills/track-invoice?query=${encodeURIComponent(query)}`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          setResults(data);
          setLoading(false);
          return;
        }
      }
    } catch (err) {
      // Backend request failed or returned non-200, proceed to fallback
    }

    // 2. Client-Side Fallback across master & all stage sources
    try {
      const fallbackUrls = [
        `${API_BASE_URL}/api/bills/master?size=10000`,
        `${API_BASE_URL}/api/bill-section/pending`,
        `${API_BASE_URL}/api/stock-officer-bills/officer/SO-1`
      ];

      const responses = await Promise.allSettled(fallbackUrls.map(u => fetch(u).then(r => r.json())));
      const allFound = [];
      const seenRegNos = new Set();

      responses.forEach(res => {
        if (res.status === 'fulfilled' && res.value) {
          const list = Array.isArray(res.value) ? res.value : (res.value.content || []);
          list.forEach(b => {
            if (!b) return;
            const inv = cleanString(b.invoiceNo);
            const reg = cleanString(b.billRegisterNo);
            const amt = cleanString(b.amount);

            const isMatch = inv === qClean ||
                            reg === qClean ||
                            (qClean.length >= 2 && (inv.includes(qClean) || reg.includes(qClean)));

            if (isMatch) {
              const regKey = b.billRegisterNo || `${b.id}-${b.invoiceNo}`;
              if (!seenRegNos.has(regKey)) {
                seenRegNos.add(regKey);
                const stageInfo = resolveHospitalDashboardInfo(b);
                allFound.push({
                  invoiceNo: b.invoiceNo || '—',
                  billRegisterNo: b.billRegisterNo || '—',
                  companyName: b.companyNameAndAddress || b.companyName || '—',
                  amount: b.amount || b.invoiceAmount || 0,
                  currentDashboard: stageInfo.currentDashboard,
                  currentLevel: stageInfo.currentLevel,
                  currentStatus: stageInfo.currentStatus,
                  receivedDate: stageInfo.receivedDate,
                  route: stageInfo.route,
                  batchNo: b.batchNo || '—'
                });
              }
            }
          });
        }
      });

      setResults(allFound);
    } catch (err) {
      console.error('Invoice tracking search error:', err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debouncedTerm) {
      performSearch(debouncedTerm);
    } else {
      setResults([]);
      setHasSearched(false);
    }
  }, [debouncedTerm, performSearch]);

  const handleClear = () => {
    setSearchTerm('');
    setDebouncedTerm('');
    setResults([]);
    setHasSearched(false);
  };

  return (
    <div style={{
      width: '100%',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      {/* Search Bar Input Container */}
      <div style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        marginBottom: results.length > 0 || (hasSearched && !loading) ? '0.85rem' : '0.25rem'
      }}>
        <div style={{ position: 'relative', flexGrow: 1 }}>
          <Search
            size={18}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#16a34a',
              pointerEvents: 'none'
            }}
          />
          <input
            type="text"
            placeholder="Search by Invoice Number or Voucher Number (அனைத்து Dashboard-களிலும் தேடுக)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '0.6rem 2.5rem 0.6rem 2.4rem',
              borderRadius: '0.5rem',
              border: '2px solid #16a34a',
              backgroundColor: '#f0fdf4',
              color: '#14532d',
              fontSize: '0.92rem',
              fontWeight: '600',
              outline: 'none',
              boxShadow: '0 1px 3px rgba(22, 163, 74, 0.12)'
            }}
          />
          {searchTerm && (
            <button
              onClick={handleClear}
              type="button"
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: '#dcfce7',
                border: 'none',
                borderRadius: '50%',
                width: '24px',
                height: '24px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#15803d',
                padding: 0
              }}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {onClose && (
          <button
            onClick={onClose}
            type="button"
            style={{
              padding: '0.5rem 0.85rem',
              borderRadius: '0.4rem',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#64748b',
              fontSize: '0.82rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Close
          </button>
        )}
      </div>

      {/* Loading Indicator */}
      {loading && (
        <div style={{
          padding: '0.75rem 1rem',
          backgroundColor: '#f0fdf4',
          border: '1.5px dashed #86efac',
          borderRadius: '0.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          color: '#166534',
          fontSize: '0.88rem',
          fontWeight: '600',
          marginBottom: '0.75rem'
        }}>
          <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⏳</span>
          Searching across all 14 hospital dashboards (Billing Entry, SO 1-5, RC, B1, B2, B3, CMCHIS, OS, JAO, RIE)...
        </div>
      )}

      {/* Empty State: No bill found */}
      {!loading && hasSearched && results.length === 0 && (
        <div style={{
          padding: '0.85rem 1.25rem',
          backgroundColor: '#fffbeb',
          border: '2px solid #fde047',
          borderRadius: '0.6rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          color: '#92400e',
          fontSize: '0.92rem',
          fontWeight: '700',
          marginBottom: '0.75rem'
        }}>
          <AlertCircle size={20} color="#d97706" />
          <div>
            <div>No bill found for the entered invoice number.</div>
            <div style={{ fontSize: '0.8rem', fontWeight: '500', color: '#b45309', marginTop: '2px' }}>
              உள்ளீடு செய்யப்பட்ட "{debouncedTerm}" Invoice / Voucher எண்ணிற்கு எந்த Dashboard-லும் பில் எதுவும் காணப்படவில்லை.
            </div>
          </div>
        </div>
      )}

      {/* GREEN COLOUR STATUS BOX(ES) */}
      {!loading && results.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.75rem' }}>
          {results.map((item, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: '#f0fdf4',
                border: '2px solid #16a34a',
                borderRadius: '0.75rem',
                padding: '1rem 1.25rem',
                boxShadow: '0 4px 10px rgba(22, 163, 74, 0.15)',
                color: '#14532d',
                position: 'relative'
              }}
            >
              {/* Box Header Badge */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1.5px solid #bbf7d0',
                paddingBottom: '0.6rem',
                marginBottom: '0.75rem',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: '#16a34a',
                    color: 'white',
                    fontWeight: '800',
                    fontSize: '0.85rem'
                  }}>
                    ✓
                  </span>
                  <span style={{ fontWeight: '800', fontSize: '1rem', color: '#166534' }}>
                    Bill Current Location & Status / பில்லின் தற்போதைய நிலை
                  </span>
                  {results.length > 1 && (
                    <span style={{
                      backgroundColor: '#15803d',
                      color: 'white',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      padding: '0.15rem 0.55rem',
                      borderRadius: '9999px'
                    }}>
                      Record {idx + 1} of {results.length}
                    </span>
                  )}
                </div>

                <div style={{
                  backgroundColor: '#dcfce7',
                  border: '1px solid #86efac',
                  padding: '0.2rem 0.65rem',
                  borderRadius: '0.4rem',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  color: '#15803d',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}>
                  <Layers size={13} />
                  <span>{item.route || 'Route 1 & Route 2'}</span>
                </div>
              </div>

              {/* 5 MANDATORY FIELDS IN GREEN STATUS BOX */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '0.75rem',
                backgroundColor: '#ffffff',
                border: '1.5px solid #86efac',
                borderRadius: '0.5rem',
                padding: '0.85rem 1rem',
                marginBottom: '0.75rem'
              }}>
                {/* 1. Invoice Number */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Invoice Number
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', marginTop: '2px' }}>
                    {item.invoiceNo || '—'}
                  </div>
                </div>

                {/* 2. Current Dashboard */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Current Dashboard
                  </div>
                  <div style={{
                    fontSize: '0.98rem',
                    fontWeight: '800',
                    color: '#15803d',
                    marginTop: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <Building2 size={16} />
                    <span>{item.currentDashboard || '—'}</span>
                  </div>
                </div>

                {/* 3. Current Level */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Current Level
                  </div>
                  <div style={{
                    fontSize: '0.95rem',
                    fontWeight: '800',
                    color: '#1e3a8a',
                    marginTop: '2px'
                  }}>
                    {item.currentLevel || '—'}
                  </div>
                </div>

                {/* 4. Current Status */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Current Status
                  </div>
                  <div style={{
                    fontSize: '0.92rem',
                    fontWeight: '800',
                    color: item.currentStatus?.includes('Final Paid') ? '#047857' : '#9a3412',
                    marginTop: '2px',
                    backgroundColor: item.currentStatus?.includes('Final Paid') ? '#d1fae5' : '#ffedd5',
                    padding: '0.15rem 0.5rem',
                    borderRadius: '0.35rem',
                    display: 'inline-block'
                  }}>
                    {item.currentStatus || '—'}
                  </div>
                </div>

                {/* 5. Received Date */}
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Received Date
                  </div>
                  <div style={{
                    fontSize: '0.98rem',
                    fontWeight: '800',
                    color: '#0f172a',
                    marginTop: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <Calendar size={15} color="#15803d" />
                    <span>{item.receivedDate || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Supporting Bill Details Row */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                fontSize: '0.82rem',
                color: '#166534',
                paddingTop: '0.2rem'
              }}>
                <div>
                  <strong style={{ color: '#0f172a' }}>Company: </strong>
                  <span>{item.companyName || '—'}</span>
                </div>
                <div>
                  <strong style={{ color: '#0f172a' }}>Amount: </strong>
                  <span style={{ fontWeight: '800', color: '#15803d' }}>
                    ₹{parseFloat(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <strong style={{ color: '#0f172a' }}>Voucher / BR No: </strong>
                  <span style={{ fontWeight: '700' }}>{item.billRegisterNo || '—'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
