import React, { useState } from 'react';
import { Calculator, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './LedgerView.css';
import StrictDateInput from './StrictDateInput';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const BankReconciliation = () => {
  const { t } = useTranslation();
  const [targetDate, setTargetDate] = useState(new Date().toISOString().split('T')[0]);
  const [passBookBalance, setPassBookBalance] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { systemBalance, status, difference }

  const handleCompare = async () => {
    if (!passBookBalance) {
      alert('Please enter Bank Pass Book Balance');
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      // Fetch data up to the target date to calculate cumulative balance
      // Note: Ideally, there is an Opening Balance API. Here we assume cumulative from beginning of time 
      // or at least fetch a very early start date. Since we don't have a specific OB endpoint in this simplified version,
      // we fetch from '2000-01-01' to targetDate to get the absolute balance.
      
      const [txRes, dsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/accounts/transactions?startDate=2000-01-01&endDate=${targetDate}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
        }),
        fetch(`${API_BASE_URL}/api/accounts/duesheet?startDate=2000-01-01&endDate=${targetDate}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('accountsToken')}` }
        })
      ]);

      if (txRes.ok && dsRes.ok) {
        const txData = await txRes.json();
        const dsData = await dsRes.json();
        
        let calculatedBankBalance = 0;

        // Calculate from Transactions
        txData.forEach(tx => {
          if (tx.transactionMode === 'BANK') {
            calculatedBankBalance += (tx.receiptAmount || 0) - (tx.expenditureAmount || 0);
          }
        });

        // Calculate from Due Sheets (Adjustments offset the balance)
        dsData.forEach(ds => {
          calculatedBankBalance += (ds.adjustedAmount || 0) - (ds.expenditureAmount || 0);
        });

        const manualBalance = parseFloat(passBookBalance);
        const difference = calculatedBankBalance - manualBalance;
        
        let status = '';
        if (Math.abs(difference) < 0.01) {
          status = 'VERIFIED';
        } else if (difference > 0) {
          status = 'CREDIT_MISSING'; // System has more money than passbook -> Passbook is missing a deposit (credit)
        } else {
          status = 'PAID_MISSING'; // System has less money than passbook -> Passbook is missing a withdrawal (debit) or system recorded an extra payment
        }

        setResult({
          systemBalance: calculatedBankBalance,
          manualBalance: manualBalance,
          difference: Math.abs(difference),
          status: status
        });
      }
    } catch (err) {
      console.error('Failed to run reconciliation', err);
      alert('Failed to connect to server for reconciliation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ledger-container" style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <div className="ledger-header-sticky" style={{ borderRadius: '8px 8px 0 0', position: 'relative', backgroundColor: '#0f172a' }}>
        <div className="ledger-header-top">
          <div className="ledger-title" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'white' }}>
            <Calculator size={24} /> Bank Reconciliation Statement (BRS)
          </div>
        </div>
      </div>

      <div className="ledger-content" style={{ backgroundColor: '#ffffff', padding: '40px 30px', borderRadius: '0 0 8px 8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
        
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-end', marginBottom: '40px' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>As On Date</label>
            <StrictDateInput 
              name="targetDate" 
              value={targetDate} 
              onChange={(e) => setTargetDate(e.target.value)} 
              style={{ width: '100%', padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.1rem' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: '#334155' }}>Bank Pass Book Balance (₹)</label>
            <input 
              type="number" 
              value={passBookBalance} 
              onChange={(e) => setPassBookBalance(e.target.value)} 
              placeholder="Enter manual balance..."
              style={{ width: '100%', padding: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 'bold' }}
            />
          </div>
          <div>
            <button 
              onClick={handleCompare}
              disabled={loading}
              style={{
                backgroundColor: '#19539d', color: 'white', border: 'none', padding: '12px 30px', 
                borderRadius: '4px', fontSize: '1.1rem', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer'
              }}
            >
              {loading ? 'Processing...' : 'Compare'}
            </button>
          </div>
        </div>

        {result && (
          <div style={{ padding: '30px', borderRadius: '8px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <h3 style={{ marginTop: 0, color: '#334155', borderBottom: '2px solid #e2e8f0', paddingBottom: '10px' }}>Reconciliation Result</h3>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '20px 0', fontSize: '1.2rem' }}>
              <span>System (Cash Book) Bank Balance:</span>
              <strong style={{ color: '#19539d' }}>₹ {result.systemBalance.toFixed(2)}</strong>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '20px 0', fontSize: '1.2rem' }}>
              <span>Manual (Pass Book) Bank Balance:</span>
              <strong>₹ {result.manualBalance.toFixed(2)}</strong>
            </div>

            <div style={{ height: '1px', backgroundColor: '#cbd5e1', margin: '20px 0' }}></div>

            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '20px 0', fontSize: '1.4rem' }}>
              <span>Difference:</span>
              <strong style={{ color: result.difference === 0 ? '#16a34a' : '#dc2626' }}>
                ₹ {result.difference.toFixed(2)}
              </strong>
            </div>

            <div style={{ marginTop: '30px', padding: '20px', borderRadius: '6px', 
              backgroundColor: result.status === 'VERIFIED' ? '#dcfce7' : '#fee2e2',
              border: `1px solid ${result.status === 'VERIFIED' ? '#bbf7d0' : '#fecaca'}`,
              display: 'flex', alignItems: 'center', gap: '15px'
            }}>
              {result.status === 'VERIFIED' && <CheckCircle size={32} color="#16a34a" />}
              {result.status !== 'VERIFIED' && <AlertTriangle size={32} color="#dc2626" />}
              
              <div>
                <h4 style={{ margin: 0, fontSize: '1.3rem', color: result.status === 'VERIFIED' ? '#16a34a' : '#dc2626' }}>
                  {result.status === 'VERIFIED' ? 'Verified Is Correct' : 'Mismatch Found'}
                </h4>
                {result.status === 'CREDIT_MISSING' && (
                  <p style={{ margin: '5px 0 0 0', color: '#991b1b' }}>
                    System balance is higher. <strong>Credit Entry Missing</strong> in Pass Book (or un-cleared deposit).
                  </p>
                )}
                {result.status === 'PAID_MISSING' && (
                  <p style={{ margin: '5px 0 0 0', color: '#991b1b' }}>
                    Pass Book balance is higher. <strong>Paid Entry Missing</strong> in System (or un-cleared cheque).
                  </p>
                )}
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};

export default BankReconciliation;
