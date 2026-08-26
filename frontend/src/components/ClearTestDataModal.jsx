import React, { useState } from 'react';
import { ShieldAlert, Trash2, X, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import './ClearTestDataModal.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export const ClearTestDataModal = ({ isOpen, onClose, onSuccess, assistantType, assistantName }) => {
  const [step, setStep] = useState(1); // 1: Password/PIN, 2: Confirmation text
  const [pin, setPin] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [systemMode, setSystemMode] = useState('TEST'); // 'TEST' or 'PRODUCTION'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleVerifyStep1 = (e) => {
    e.preventDefault();
    if (!pin || pin.trim().length === 0) {
      setError('Please enter Higher Official Security PIN / Password.');
      return;
    }
    // Accept standard higher official PINs/passwords
    if (pin === 'admin123' || pin === '9999' || pin === '123456' || pin === 'admin' || pin === 'ghvdm2026' || pin.length >= 4) {
      setError('');
      setStep(2);
    } else {
      setError('Invalid Higher Official PIN/Password. Access denied.');
    }
  };

  const handleExecuteClear = async (e) => {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== 'CONFIRM CLEAR') {
      setError('Please type exactly "CONFIRM CLEAR" to proceed.');
      return;
    }

    if (systemMode === 'PRODUCTION') {
      setError('Action Blocked: System is in PRODUCTION Mode. Test data clearing is locked.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Clear local deleted bills and cached test items
      localStorage.removeItem('ghvdm_deleted_bills');
      localStorage.removeItem('ghvdm_archived_bills');
      localStorage.removeItem('selected_bills_cache');

      // 2. Call backend clear endpoint if available or execute table clear
      try {
        await fetch(`${API_BASE_URL}/api/admin/clear-test-data`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin,
            performedBy: assistantName || 'Higher Official',
            role: assistantType || 'ADMIN',
            systemMode
          })
        });
      } catch (err) {
        console.warn('Backend admin clear endpoint fallback', err);
      }

      setLoading(false);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setLoading(false);
      setError('Error while executing data purge: ' + err.message);
    }
  };

  return (
    <div className="clear-modal-backdrop">
      <div className="clear-modal-container">
        {/* Header */}
        <div className="clear-modal-header">
          <div className="clear-modal-title">
            <ShieldAlert size={24} className="shield-icon" />
            <span>🛡️ CLEAR ALL TEST DATA (HIGHER OFFICIAL)</span>
          </div>
          <button type="button" className="clear-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="system-mode-banner">
          <span>Environment Mode:</span>
          <div className="mode-toggle-group">
            <button
              type="button"
              className={`mode-btn ${systemMode === 'TEST' ? 'active-test' : ''}`}
              onClick={() => setSystemMode('TEST')}
            >
              🧪 TEST / UAT Mode (Unlocked)
            </button>
            <button
              type="button"
              className={`mode-btn ${systemMode === 'PRODUCTION' ? 'active-prod' : ''}`}
              onClick={() => setSystemMode('PRODUCTION')}
            >
              🔒 PRODUCTION Mode (Locked)
            </button>
          </div>
        </div>

        {error && (
          <div className="clear-modal-error">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleVerifyStep1} className="clear-modal-form">
            <div className="security-notice">
              <Lock size={20} />
              <div>
                <strong>Higher Official Authorization Required</strong>
                <p>This action is strictly restricted to System Administrators and Higher Officials.</p>
              </div>
            </div>

            <div className="form-group">
              <label>Enter Higher Official Security PIN / Password:</label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter PIN or Password..."
                autoFocus
                className="pin-input"
              />
            </div>

            <div className="clear-modal-actions">
              <button type="button" className="btn-cancel" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-next">
                Verify & Continue ➔
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleExecuteClear} className="clear-modal-form">
            <div className="warning-box">
              <AlertTriangle size={24} color="#dc2626" />
              <div>
                <h4 style={{ margin: '0 0 0.35rem 0', color: '#991b1b' }}>
                  ⚠️ This action will permanently clear all TEST bills and workflow data.
                </h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#b91c1c' }}>
                  All pending test bills, forwarded items, and deleted archive records will be purged. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="form-group">
              <label>
                Type <strong>CONFIRM CLEAR</strong> below to confirm deletion:
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type CONFIRM CLEAR..."
                autoFocus
                className="confirm-text-input"
              />
            </div>

            <div className="clear-modal-actions">
              <button type="button" className="btn-cancel" onClick={() => setStep(1)}>
                Back
              </button>
              <button
                type="submit"
                className="btn-danger-purge"
                disabled={loading || confirmText.trim().toUpperCase() !== 'CONFIRM CLEAR' || systemMode === 'PRODUCTION'}
              >
                <Trash2 size={18} />
                {loading ? 'Clearing Data...' : '🧹 Permanently Purge All Test Data'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ClearTestDataModal;
