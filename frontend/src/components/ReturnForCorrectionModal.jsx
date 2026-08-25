import React, { useState } from 'react';
import { RotateCcw, AlertTriangle, Paperclip, X, CheckSquare, Square, Send } from 'lucide-react';

const REASON_OPTIONS = [
  { id: 'inv_details', label: 'Invoice details correction', labelTa: 'விலைப்பட்டியல் விவரங்கள் திருத்தம்' },
  { id: 'amount', label: 'Amount correction', labelTa: 'தொகை திருத்தம்' },
  { id: 'comp_details', label: 'Company details correction', labelTa: 'நிறுவன விவரங்கள் திருத்தம்' },
  { id: 'inv_date', label: 'Invoice date correction', labelTa: 'விலைப்பட்டியல் தேதி திருத்தம்' },
  { id: 'bill_reg', label: 'Bill Register details correction', labelTa: 'பட்டியல் பதிவு எண் விவரங்கள் திருத்தம்' },
  { id: 'so_details', label: 'Supply Order details correction', labelTa: 'வழங்கல் ஆணை (Supply Order) விவரங்கள் திருத்தம்' },
  { id: 'exp_head', label: 'Expenditure Head correction', labelTa: 'செலவுத் தலைப்பு திருத்தம்' },
  { id: 'doc_missing', label: 'Supporting document missing', labelTa: 'இணைப்பு ஆவணங்கள் விடுபட்டுள்ளது' },
  { id: 'gst_bank', label: 'GST / Bank details correction', labelTa: 'GST / வங்கி விவரங்கள் திருத்தம்' },
  { id: 'other', label: 'Other', labelTa: 'இதர காரணங்கள்' }
];

const RECIPIENT_OPTIONS = [
  { id: 'BILL_ENTRY', label: 'Bill Entry Operator / Billing Portal', labelTa: 'பில் பதிவு செய்பவர்' },
  { id: 'STOCK_OFFICER_1', label: 'Stock Officer 1 (SO-1)', labelTa: 'சரக்கு அலுவலர் 1' },
  { id: 'STOCK_OFFICER_2', label: 'Stock Officer 2 (SO-2)', labelTa: 'சரக்கு அலுவலர் 2' },
  { id: 'STOCK_OFFICER_3', label: 'Stock Officer 3 (SO-3)', labelTa: 'சரக்கு அலுவலர் 3' },
  { id: 'STOCK_OFFICER_4', label: 'Stock Officer 4 (SO-4)', labelTa: 'சரக்கு அலுவலர் 4' },
  { id: 'STOCK_OFFICER_5', label: 'Stock Officer 5 (SO-5)', labelTa: 'சரக்கு அலுவலர் 5' },
  { id: 'RECORD_CLERK', label: 'Record Clerk (RC Section)', labelTa: 'பதிவேடு எழுத்தர்' },
  { id: 'ASSISTANT_1', label: 'Assistant 1 (A1)', labelTa: 'உதவியாளர் 1' },
  { id: 'ASSISTANT_2', label: 'Assistant 2 (A2)', labelTa: 'உதவியாளர் 2' },
  { id: 'ASSISTANT_3', label: 'Assistant 3 (A3 / CMCHIS)', labelTa: 'உதவியாளர் 3' },
  { id: 'ASSISTANT_4', label: 'Assistant 4 (Accountant)', labelTa: 'கணக்காளர் (A4)' }
];

export const ReturnForCorrectionModal = ({
  isOpen,
  onClose,
  onSubmit,
  selectedCount = 1,
  defaultReturnTo = 'BILL_ENTRY',
  fromRole = 'Stock Officer'
}) => {
  const [selectedReasons, setSelectedReasons] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [returnTo, setReturnTo] = useState(defaultReturnTo);
  const [attachment, setAttachment] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState('');

  if (!isOpen) return null;

  const toggleReason = (label) => {
    if (selectedReasons.includes(label)) {
      setSelectedReasons(selectedReasons.filter(r => r !== label));
    } else {
      setSelectedReasons([...selectedReasons, label]);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (selectedReasons.length === 0 && !remarks.trim()) {
      setValidationError('Please select at least one return reason or enter remarks / தயவுசெய்து ஒரு காரணத்தைத் தேர்ந்தெடுக்கவும்.');
      return;
    }

    setValidationError('');
    setIsSubmitting(true);
    try {
      await onSubmit({
        reasons: selectedReasons.join(', '),
        remarks: remarks.trim(),
        returnTo,
        attachment
      });
      onClose();
    } catch (err) {
      setValidationError(err.message || 'Failed to submit return request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 99999,
      padding: '1rem',
      backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '1rem',
        maxWidth: '680px',
        width: '100%',
        maxHeight: '92vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        animation: 'fadeIn 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.2rem 1.5rem',
          backgroundColor: '#fffbeb',
          borderBottom: '1px solid #fde68a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              backgroundColor: '#f59e0b',
              color: 'white',
              width: '38px',
              height: '38px',
              borderRadius: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <RotateCcw size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: '#92400e' }}>
                Return Bill for Correction
              </h2>
              <div style={{ fontSize: '0.8rem', color: '#b45309', marginTop: '2px' }}>
                திருத்தத்திற்காக திருப்பி அனுப்புதல் ({selectedCount} Bill{selectedCount > 1 ? 's' : ''} Selected)
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '0.25rem',
              borderRadius: '0.375rem'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleFormSubmit} style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1 }}>
          {validationError && (
            <div style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '0.5rem',
              color: '#b91c1c',
              fontSize: '0.85rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <AlertTriangle size={16} />
              <span>{validationError}</span>
            </div>
          )}

          {/* Return Reason Checkboxes */}
          <div style={{ marginBottom: '1.2rem' }}>
            <label style={{ display: 'block', fontWeight: '700', fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.5rem' }}>
              1. Return Reason / திருத்தக் காரணங்கள்: <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '0.5rem',
              maxHeight: '180px',
              overflowY: 'auto',
              padding: '0.75rem',
              backgroundColor: '#f8fafc',
              borderRadius: '0.5rem',
              border: '1px solid #e2e8f0'
            }}>
              {REASON_OPTIONS.map((item) => {
                const isChecked = selectedReasons.includes(item.label);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleReason(item.label)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      padding: '0.4rem 0.5rem',
                      borderRadius: '0.375rem',
                      backgroundColor: isChecked ? '#fef3c7' : 'white',
                      border: `1px solid ${isChecked ? '#f59e0b' : '#e2e8f0'}`,
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    <div style={{ color: isChecked ? '#d97706' : '#94a3b8', marginTop: '2px' }}>
                      {isChecked ? <CheckSquare size={16} /> : <Square size={16} />}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#334155' }}>
                      <div style={{ fontWeight: isChecked ? '600' : '500' }}>{item.label}</div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{item.labelTa}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Remarks Textarea */}
          <div style={{ marginBottom: '1.2rem' }}>
            <label style={{ display: 'block', fontWeight: '700', fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.4rem' }}>
              2. Remarks / Correction Details (என்ன திருத்த வேண்டும்?):
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter detailed instructions for correction / திருத்தம் செய்ய வேண்டிய குறிப்புகளை இங்கே தட்டச்சு செய்யவும்..."
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.5rem',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                color: '#1e293b',
                resize: 'vertical',
                outline: 'none',
                fontFamily: 'inherit'
              }}
            />
          </div>

          {/* Return To Dropdown */}
          <div style={{ marginBottom: '1.2rem' }}>
            <label style={{ display: 'block', fontWeight: '700', fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.4rem' }}>
              3. Return To / யாருக்கு திருப்பி அனுப்ப வேண்டும்?: <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <select
              value={returnTo}
              onChange={(e) => setReturnTo(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '0.5rem',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: '600',
                color: '#1e293b',
                backgroundColor: 'white',
                outline: 'none'
              }}
            >
              {RECIPIENT_OPTIONS.map(opt => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} — {opt.labelTa}
                </option>
              ))}
            </select>
          </div>

          {/* Optional Attachment */}
          <div>
            <label style={{ display: 'block', fontWeight: '700', fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.4rem' }}>
              4. Supporting Document / Attachment (தேவையானால் இணைப்பு கோப்பு சேர்க்கலாம்):
            </label>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.5rem 0.75rem',
              border: '1px dashed #cbd5e1',
              borderRadius: '0.5rem',
              backgroundColor: '#f8fafc'
            }}>
              <Paperclip size={18} color="#64748b" />
              <input
                type="file"
                onChange={(e) => setAttachment(e.target.files ? e.target.files[0] : null)}
                style={{ fontSize: '0.82rem', color: '#475569', flex: 1 }}
              />
              {attachment && (
                <span style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: '600' }}>
                  {attachment.name}
                </span>
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div style={{
          padding: '1rem 1.5rem',
          backgroundColor: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem'
        }}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            style={{
              padding: '0.6rem 1.25rem',
              backgroundColor: '#e2e8f0',
              color: '#334155',
              border: 'none',
              borderRadius: '0.5rem',
              fontWeight: '600',
              fontSize: '0.88rem',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleFormSubmit}
            disabled={isSubmitting}
            style={{
              padding: '0.6rem 1.5rem',
              backgroundColor: '#d97706',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              opacity: isSubmitting ? 0.7 : 1,
              boxShadow: '0 2px 4px rgba(217, 119, 6, 0.3)'
            }}
          >
            <RotateCcw size={16} />
            {isSubmitting ? 'Returning...' : 'Return for Correction'}
          </button>
        </div>
      </div>
    </div>
  );
};
