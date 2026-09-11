import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';

/**
 * StrictDateInput Component
 * Strictly enforces DD-MM-YYYY format only.
 * Allows direct typing (auto-formatting DD-MM-YYYY) and calendar picker sync.
 */
const StrictDateInput = ({ 
  value = '', 
  onChange, 
  onKeyDown,
  name, 
  id, 
  placeholder = 'dd-mm-yyyy', 
  required = false, 
  className = '',
  tabIndex
}) => {
  const hiddenNativeDateRef = useRef(null);

  // Convert standard YYYY-MM-DD or DD-MM-YYYY to display DD-MM-YYYY
  const toDisplayFormat = (val) => {
    if (!val) return '';
    // If val is YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const [y, m, d] = val.split('-');
      return `${d}-${m}-${y}`;
    }
    return val;
  };

  // Convert DD-MM-YYYY to YYYY-MM-DD for native input
  const toNativeFormat = (val) => {
    if (!val) return '';
    if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
      const [d, m, y] = val.split('-');
      return `${y}-${m}-${d}`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return val;
    }
    return '';
  };

  const displayVal = toDisplayFormat(value);

  // Auto-mask typing to enforce DD-MM-YYYY
  const handleTextChange = (e) => {
    let raw = e.target.value.replace(/[^\d-]/g, '');
    // If typing digits without hyphens
    const digits = raw.replace(/\D/g, '');
    let formatted = digits;
    if (digits.length > 2 && digits.length <= 4) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    } else if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4, 8)}`;
    }
    
    if (onChange) {
      // Send formatted DD-MM-YYYY
      onChange({
        target: {
          name: name,
          value: formatted
        }
      });
    }
  };

  // Native date picker selection
  const handleNativeDateChange = (e) => {
    const rawNative = e.target.value; // YYYY-MM-DD
    if (rawNative) {
      const [y, m, d] = rawNative.split('-');
      const ddmmyyyy = `${d}-${m}-${y}`;
      if (onChange) {
        onChange({
          target: {
            name: name,
            value: ddmmyyyy
          }
        });
      }
    }
  };

  const openPicker = () => {
    if (hiddenNativeDateRef.current) {
      if (typeof hiddenNativeDateRef.current.showPicker === 'function') {
        hiddenNativeDateRef.current.showPicker();
      } else {
        hiddenNativeDateRef.current.focus();
        hiddenNativeDateRef.current.click();
      }
    }
  };

  return (
    <div className={`strict-date-input-wrap ${className}`}>
      <input
        type="text"
        id={id}
        name={name}
        value={displayVal}
        placeholder={placeholder}
        required={required}
        maxLength={10}
        onChange={handleTextChange}
        onKeyDown={onKeyDown}
        tabIndex={tabIndex}
        className="strict-date-input"
        autoComplete="off"
      />
      <button 
        type="button" 
        className="strict-date-calendar-btn"
        onClick={openPicker}
        tabIndex={-1}
        title="Open calendar (DD-MM-YYYY)"
      >
        <Calendar size={16} />
      </button>

      {/* Invisible HTML5 date picker for easy calendar popup */}
      <input
        type="date"
        ref={hiddenNativeDateRef}
        value={toNativeFormat(displayVal)}
        onChange={handleNativeDateChange}
        tabIndex={-1}
        aria-hidden="true"
        className="strict-date-native-hidden"
      />
    </div>
  );
};

export default StrictDateInput;
