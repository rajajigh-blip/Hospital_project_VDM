/**
 * ============================================================================
 * GLOBAL TEXT CASE FORMATTING UTILITY
 * ============================================================================
 * Implements automatic Keyboard Caps-Lock-Independent Text Formatting across
 * the entire application for all existing and future Text Input Fields:
 *
 * 1. DEFAULT RULE (Title Case / Word-by-Word Capitalisation):
 *    First letter of every word = CAPITAL LETTER (A-Z)
 *    Remaining letters of every word = small letters (a-z)
 *    Examples:
 *      "RAJA" -> "Raja"
 *      "raja" -> "Raja"
 *      "rAJA" -> "Raja"
 *      "TAMILNADU" -> "Tamilnadu"
 *      "raja kumar" -> "Raja Kumar"
 *      "TAMIL CHELVI" -> "Tamil Chelvi"
 *      "r REVATHI DEVI" -> "R Revathi Devi"
 *      "VIRUDHACHALAM CUDDALORE DISTRICT" -> "Virudhachalam Cuddalore District"
 *
 * 2. DISCHARGE SUMMARY RULE (Sentence Case Formatting):
 *    First letter of every sentence (and after every Full Stop '.') = CAPITAL
 *    Subsequent letters in the sentence = small letters
 *    Example:
 *      "PATIENT WAS ADMITTED WITH FEVER. PATIENT WAS TREATED AND DISCHARGED."
 *      -> "Patient was admitted with fever. Patient was treated and discharged."
 *
 * 3. UPPERCASE EXCEPTION RULE:
 *    Preserves fields explicitly designated for UPPERCASE (Government codes,
 *    IFSC, PAN, GSTIN, IDs, IP/OP Numbers, confirmation codes, etc.).
 * ============================================================================
 */

// 1. Word-by-Word Title Case Formatter (Caps Lock Independent)
export function formatGlobalTitleCase(text) {
  if (typeof text !== 'string' || !text) return text;
  return text.replace(/[A-Za-z]+/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

// 2. Sentence Case Formatter for Discharge Summary (Caps Lock Independent)
export function formatGlobalSentenceCase(text) {
  if (typeof text !== 'string' || !text) return text;
  const lower = text.toLowerCase();
  return lower.replace(/(^\s*|[.!?\n]\s*)([a-z])/g, (_, prefix, letter) => {
    return prefix + letter.toUpperCase();
  });
}

// Input types that should never be text-case formatted
const EXCLUDED_INPUT_TYPES = new Set([
  'number',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'password',
  'email',
  'url',
  'tel',
  'checkbox',
  'radio',
  'file',
  'range',
  'color',
  'hidden',
  'submit',
  'button',
  'reset',
  'image'
]);

// Patterns identifying Uppercase Government Code / ID / Technical Exception fields
const UPPERCASE_EXCEPTION_PATTERNS = [
  /\bifsc\b/i,
  /\bpan[_\-\s]?no\b/i,
  /\bgst(in|no)?\b/i,
  /\bhsn\b/i,
  /\bddo[_\-\s]?code\b/i,
  /\bdp[_\-\s]?code\b/i,
  /\bhoa[_\-\s]?code\b/i,
  /\bgovt?[_\-\s]?code\b/i,
  /\bscheme[_\-\s]?code\b/i,
  /\bbank[_\-\s]?code\b/i,
  /\butr[_\-\s]?no\b/i,
  /\bmicr\b/i,
  /\b(ip|op|ar|mlc|uhid)[_\-\s]?(no|number|id|code)\b/i,
  /\bpatient[_\-\s]?id\b/i,
  /\bcustom[_\-\s]?patient[_\-\s]?id\b/i,
  /\btender[_\-\s]?(id|no|code|ref)\b/i,
  /\bbatch[_\-\s]?(no|id|code)\b/i,
  /\bvoucher[_\-\s]?(no|id|code)\b/i,
  /\bcheque[_\-\s]?(no|number)\b/i,
  /\binvoice[_\-\s]?(no|number|code)\b/i,
  /\bbill[_\-\s]?(no|number|code|reg)\b/i,
  /\botp\b/i,
  /\bconfirm\s+clear\b/i
];

// Patterns that explicitly identify Name or Address fields (always Title Case even if near an ID)
const EXPLICIT_TITLE_CASE_PATTERNS = [
  /\bname\b/i,
  /\bnurse\b/i,
  /\bpatient\s*name\b/i,
  /\bstaff\b/i,
  /\bfather\b/i,
  /\bmother\b/i,
  /\brelative\b/i,
  /\bcontractor\b/i,
  /\bsupplier\b/i,
  /\bofficer\b/i,
  /\bdoctor\b/i,
  /\baddress\b/i,
  /\bvillage\b/i,
  /\bstreet\b/i,
  /\btaluk\b/i,
  /\bdistrict\b/i,
  /\bcity\b/i,
  /\bstate\b/i,
  /\bplace\b/i,
  /\boccupation\b/i,
  /\bremarks\b/i,
  /\bward\b/i
];

// Patterns identifying Discharge Summary fields (Sentence Case)
const DISCHARGE_SUMMARY_PATTERNS = [
  /summaryremarksinput/i,
  /dischargesummary/i,
  /summarytext/i,
  /discharge\s*summary/i,
  /clinical\s*summary/i,
  /treatment\s*summary/i,
  /summary\s*\/\s*remarks/i,
  /enter\s+summary\s+or\s+remarks/i
];

/**
 * Collects metadata text (id, name, placeholder, aria-label, associated label text) for an input element
 */
function getElementFieldSignature(el) {
  if (!el) return '';
  const id = el.id || '';
  const name = el.name || '';
  const placeholder = el.getAttribute('placeholder') || '';
  const ariaLabel = el.getAttribute('aria-label') || '';
  const title = el.getAttribute('title') || '';
  const className = typeof el.className === 'string' ? el.className : '';

  let labelText = '';
  try {
    if (id) {
      const explicitLabel = document.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (explicitLabel) labelText += ' ' + (explicitLabel.textContent || '');
    }
    const parentLabel = el.closest('label');
    if (parentLabel) {
      labelText += ' ' + (parentLabel.textContent || '');
    } else if (el.parentElement) {
      const siblingLabel = el.parentElement.querySelector('label');
      if (siblingLabel) labelText += ' ' + (siblingLabel.textContent || '');
    }
  } catch (e) {
    // ignore selector errors
  }

  return `${id} ${name} ${placeholder} ${ariaLabel} ${title} ${className} ${labelText}`.trim();
}

/**
 * Determines which formatting rule applies to a given DOM input/textarea:
 * - 'NONE'      : Do not modify (numbers, dates, passwords, emails, or Uppercase Government Code/ID fields)
 * - 'SENTENCE'  : Discharge Summary Sentence Case
 * - 'TITLE'     : Default Global Title Case (First letter Capital, remaining letters small)
 */
export function getFormattingModeForElement(el) {
  if (!el || !el.tagName) return 'NONE';
  const tag = el.tagName.toUpperCase();
  if (tag !== 'INPUT' && tag !== 'TEXTAREA') return 'NONE';
  if (el.readOnly || el.disabled) return 'NONE';

  // Explicit data attribute override if provided on element
  const explicitCase = (el.getAttribute('data-case') || el.getAttribute('data-text-case') || '').toLowerCase();
  if (explicitCase === 'none' || explicitCase === 'raw') return 'NONE';
  if (explicitCase === 'uppercase' || explicitCase === 'upper') return 'NONE';
  if (explicitCase === 'sentence') return 'SENTENCE';
  if (explicitCase === 'title') return 'TITLE';

  // Never apply Capital / Small / First Letter Capital / Uppercase rules on Login pages or inside Login forms
  try {
    const currentPath = (typeof window !== 'undefined' && window.location ? window.location.pathname : '').toLowerCase();
    if (currentPath === '/' || currentPath.includes('login') || currentPath.includes('auth')) {
      return 'NONE';
    }
    if (
      el.closest &&
      el.closest('.login-form, .auth-form, .login-card, .login-wrapper, .auth-page, .landing-wrapper, [data-login-form]')
    ) {
      return 'NONE';
    }
  } catch (e) {
    // ignore DOM lookup errors
  }

  if (tag === 'INPUT') {
    const inputType = (el.getAttribute('type') || 'text').toLowerCase().trim();
    if (EXCLUDED_INPUT_TYPES.has(inputType)) return 'NONE';
    if (el.getAttribute('inputmode') === 'numeric' || el.getAttribute('inputmode') === 'decimal') {
      return 'NONE';
    }
  }

  // Check if inline or computed style explicitly mandates uppercase
  if (el.style && el.style.textTransform && el.style.textTransform.toLowerCase() === 'uppercase') {
    return 'NONE';
  }

  const signature = getElementFieldSignature(el);

  // Exclude username, user ID, email, password, login, or URL fields identified by name/placeholder/label
  if (
    /\b(username|user\s*name|user\s*id|userid|identifier|email|e-mail|password|passcode|pass|login|url|website|http)\b/i.test(
      signature
    )
  ) {
    return 'NONE';
  }

  // Check if this is a Discharge Summary field -> Sentence Case
  for (const pat of DISCHARGE_SUMMARY_PATTERNS) {
    if (pat.test(signature)) {
      return 'SENTENCE';
    }
  }

  // Also if it's a textarea on a discharge route and mentions summary/remarks/condition/advice
  if (tag === 'TEXTAREA') {
    const path = (typeof window !== 'undefined' && window.location ? window.location.pathname : '').toLowerCase();
    if (path.includes('discharge') || path.includes('patient-summary')) {
      return 'SENTENCE';
    }
  }

  // If explicitly a Name or Address field, always apply Title Case
  for (const pat of EXPLICIT_TITLE_CASE_PATTERNS) {
    if (pat.test(signature)) {
      return 'TITLE';
    }
  }

  // Check Uppercase Exception patterns (Government codes, IDs, IP/OP No, IFSC, GST, etc.)
  for (const pat of UPPERCASE_EXCEPTION_PATTERNS) {
    if (pat.test(signature)) {
      return 'NONE';
    }
  }

  // Default Rule for all text input fields across the software: Title Case
  return 'TITLE';
}

/**
 * Applies the appropriate formatting to an input/textarea DOM element in-place
 * while preserving cursor position and syncing with React's internal _valueTracker.
 */
function applyFormattingToElement(el) {
  const mode = getFormattingModeForElement(el);
  if (mode === 'NONE') return;

  const rawValue = el.value;
  if (typeof rawValue !== 'string' || rawValue.length === 0) return;

  const formattedValue =
    mode === 'SENTENCE'
      ? formatGlobalSentenceCase(rawValue)
      : formatGlobalTitleCase(rawValue);

  if (formattedValue === rawValue) return;

  // Save current caret / selection indices
  let selStart = null;
  let selEnd = null;
  let selDir = null;
  try {
    selStart = el.selectionStart;
    selEnd = el.selectionEnd;
    selDir = el.selectionDirection;
  } catch (e) {
    // Ignore if input type doesn't support selectionStart
  }

  // Obtain native value setter from prototype so React detects the updated value
  const proto =
    el.tagName.toUpperCase() === 'TEXTAREA'
      ? window.HTMLTextAreaElement?.prototype
      : window.HTMLInputElement?.prototype;
  const nativeValueSetter = proto
    ? Object.getOwnPropertyDescriptor(proto, 'value')?.set
    : null;

  const tracker = el._valueTracker;
  const previousTrackedValue = tracker ? tracker.getValue() : undefined;

  if (nativeValueSetter) {
    nativeValueSetter.call(el, formattedValue);
  } else {
    el.value = formattedValue;
  }

  // Ensure React's _valueTracker sees a change even if the previous React state equaled formattedValue
  if (tracker && previousTrackedValue === formattedValue) {
    tracker.setValue(rawValue);
  }

  // Restore caret position
  if (selStart !== null && selEnd !== null) {
    try {
      el.setSelectionRange(selStart, selEnd, selDir || 'none');
    } catch (e) {
      // Ignore
    }
  }
}

let isInstalled = false;

/**
 * Installs the Global Capture-Phase Input Listener on `window`.
 * Because `window` capture phase runs BEFORE React's root event delegation,
 * React's `onChange(e)` receives the formatted value automatically on every keystroke and paste.
 */
export function installGlobalTextCaseFormatter() {
  if (isInstalled || typeof window === 'undefined') return;
  isInstalled = true;

  const handleCaptureInput = (event) => {
    const target = event?.target;
    if (!target) return;
    applyFormattingToElement(target);
  };

  window.addEventListener('input', handleCaptureInput, true);
  window.addEventListener('change', handleCaptureInput, true);
}
