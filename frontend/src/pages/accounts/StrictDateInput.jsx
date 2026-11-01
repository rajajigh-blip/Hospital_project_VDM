import React, { useState, useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { Calendar } from 'lucide-react';

/**
 * Converts various date formats (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY)
 * to strictly display DD/MM/YYYY.
 */
export const toDisplayDDMMYYYY = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
    const [d, m, y] = s.split('-');
    return `${d}/${m}/${y}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return s;
};

/**
 * Converts DD/MM/YYYY or DD-MM-YYYY to standard ISO YYYY-MM-DD.
 */
export const toISODate = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split('/');
    return `${y}-${m}-${d}`;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
    const [d, m, y] = s.split('-');
    return `${y}-${m}-${d}`;
  }
  return '';
};

/**
 * Validates whether a DD/MM/YYYY string represents a real calendar date.
 */
export const isValidDDMMYYYY = (str) => {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return false;
  const [dStr, mStr, yStr] = str.split('/');
  const day = parseInt(dStr, 10);
  const month = parseInt(mStr, 10);
  const year = parseInt(yStr, 10);
  if (month < 1 || month > 12) return false;
  if (year < 1900 || year > 2100) return false;
  const maxDays = new Date(year, month, 0).getDate();
  return day >= 1 && day <= maxDays;
};

/**
 * StrictDateInput Component
 * 
 * Solves the browser locale issue where <input type="date"> renders as MM/DD/YYYY
 * on computers with US Windows/browser settings.
 * 
 * Features:
 * 1. Displays strictly in DD/MM/YYYY format across all computers, OSes, and browsers.
 * 2. Background placeholder is strictly 'dd/mm/yyyy'.
 * 3. Enforces DD/MM/YYYY typing method with auto-slashing mask.
 * 4. Interactive calendar picker button with popup sync.
 * 5. Passes standard ISO (YYYY-MM-DD) to onChange for backend SQL compatibility.
 */
const StrictDateInput = forwardRef(({ 
  value = '', 
  onChange, 
  onKeyDown,
  onBlur,
  name = 'date', 
  id, 
  placeholder = 'dd/mm/yyyy', 
  required = false, 
  disabled = false,
  mouseOnly = false,
  className = '',
  style = {},
  containerStyle = {},
  tabIndex
}, ref) => {
  const textInputRef = useRef(null);
  const nativePickerRef = useRef(null);

  // Expose focus/select/DOM node to parent ref
  useImperativeHandle(ref, () => textInputRef.current);

  // Local state for the displayed text (always DD/MM/YYYY)
  const [displayValue, setDisplayValue] = useState(() => toDisplayDDMMYYYY(value));

  // Keep display synchronized when parent changes value externally
  useEffect(() => {
    setDisplayValue(toDisplayDDMMYYYY(value));
  }, [value]);

  // Compute ISO string for the hidden native date picker
  const currentIso = toISODate(value) || toISODate(displayValue) || '';

  // Direct typing with auto-masking
  const handleTextChange = (e) => {
    if (mouseOnly) return;
    const rawInput = e.target.value;
    
    // Allow digits and slashes/hyphens only
    const cleanChars = rawInput.replace(/[^\d/-]/g, '').replace(/-/g, '/');
    const digitsOnly = cleanChars.replace(/\D/g, '').slice(0, 8);
    
    let formatted = '';
    if (digitsOnly.length === 0) {
      formatted = '';
    } else if (digitsOnly.length <= 2) {
      formatted = digitsOnly;
      if (digitsOnly.length === 2 && (cleanChars.endsWith('/') || rawInput.length === 3)) {
        formatted += '/';
      }
    } else if (digitsOnly.length <= 4) {
      formatted = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
      if (digitsOnly.length === 4 && (cleanChars.endsWith('/') || rawInput.length === 6)) {
        formatted += '/';
      }
    } else {
      formatted = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
    }

    setDisplayValue(formatted);

    // If empty, notify parent of clear
    if (formatted === '') {
      if (onChange) {
        onChange({
          target: {
            name: name,
            value: '',
            displayValue: ''
          }
        });
      }
      return;
    }

    // If complete date (10 chars e.g. 30/09/2026) and valid, notify parent with ISO
    if (formatted.length === 10 && isValidDDMMYYYY(formatted)) {
      const iso = toISODate(formatted);
      if (onChange) {
        onChange({
          target: {
            name: name,
            value: iso,
            displayValue: formatted
          }
        });
      }
    }
  };

  // On blur, pad single-digit entries (e.g. 1/7/2026 -> 01/07/2026) or revert invalid
  const handleInputBlur = (e) => {
    let cur = displayValue.trim();
    if (cur) {
      // Check if user entered something like 1/7/2026 or 1-7-2026
      const parts = cur.split(/[/ -]/).filter(Boolean);
      if (parts.length === 3) {
        const d = parts[0].padStart(2, '0');
        const m = parts[1].padStart(2, '0');
        let y = parts[2];
        if (y.length === 2) y = `20${y}`;
        const candidate = `${d}/${m}/${y}`;
        if (isValidDDMMYYYY(candidate)) {
          setDisplayValue(candidate);
          const iso = toISODate(candidate);
          if (onChange) {
            onChange({
              target: {
                name: name,
                value: iso,
                displayValue: candidate
              }
            });
          }
          if (onBlur) onBlur(e);
          return;
        }
      }

      // If invalid and not a complete date, reset to last valid prop value
      if (!isValidDDMMYYYY(cur)) {
        setDisplayValue(toDisplayDDMMYYYY(value));
      }
    }

    if (onBlur) onBlur(e);
  };

  // Calendar picker selection handler
  const handleNativeDateChange = (e) => {
    const iso = e.target.value; // YYYY-MM-DD
    if (iso) {
      const dmy = toDisplayDDMMYYYY(iso);
      setDisplayValue(dmy);
      if (onChange) {
        onChange({
          target: {
            name: name,
            value: iso,
            displayValue: dmy
          }
        });
      }
    }
  };

  const openCalendarPicker = () => {
    if (nativePickerRef.current) {
      if (typeof nativePickerRef.current.showPicker === 'function') {
        try {
          nativePickerRef.current.showPicker();
          return;
        } catch (_) {}
      }
      nativePickerRef.current.focus();
      nativePickerRef.current.click();
    }
  };

  return (
    <div 
      className="strict-date-container" 
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        boxSizing: 'border-box',
        ...containerStyle
      }}
    >
      <input
        ref={textInputRef}
        type="text"
        id={id}
        name={name}
        value={displayValue}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={mouseOnly}
        onClick={mouseOnly && !disabled ? openCalendarPicker : undefined}
        maxLength={10}
        onChange={handleTextChange}
        onKeyDown={onKeyDown}
        onBlur={handleInputBlur}
        tabIndex={tabIndex}
        autoComplete="off"
        className={className}
        style={{
          width: '100%',
          paddingRight: '36px',
          boxSizing: 'border-box',
          ...(mouseOnly ? { cursor: disabled ? 'not-allowed' : 'pointer' } : {}),
          ...style
        }}
      />

      {/* Visual Calendar Icon */}
      <button
        type="button"
        tabIndex={-1}
        onClick={openCalendarPicker}
        title="Open Calendar (dd/mm/yyyy)"
        style={{
          position: 'absolute',
          right: '8px',
          top: '50%',
          transform: 'translateY(-50%)',
          background: 'none',
          border: 'none',
          padding: '2px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: '#64748b',
          zIndex: 2
        }}
      >
        <Calendar size={18} />
      </button>

      {/* Invisible HTML5 date picker positioned over button for native click popup */}
      <input
        type="date"
        ref={nativePickerRef}
        value={currentIso}
        onChange={handleNativeDateChange}
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        style={{
          position: 'absolute',
          right: '4px',
          top: '0',
          width: '32px',
          height: '100%',
          opacity: 0,
          cursor: disabled ? 'not-allowed' : 'pointer',
          zIndex: 3,
          border: 'none',
          background: 'transparent'
        }}
      />
    </div>
  );
});

StrictDateInput.displayName = 'StrictDateInput';

export default StrictDateInput;
