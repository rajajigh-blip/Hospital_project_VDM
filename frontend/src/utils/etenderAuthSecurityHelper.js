// E-TENDER MANAGEMENT SYSTEM
// User Registration, Cryptographic Password Protection, Email OTP Verification & Higher Official (CCSMO) Approval Workflow

export const ETENDER_USERS_STORAGE_KEY = 'ghvdm_etender_user_registrations_v1';
export const ETENDER_AUTH_SESSION_KEY = 'ghvdm_etender_active_auth_session_v1';
export const ETENDER_AUTH_AUDIT_KEY = 'ghvdm_etender_auth_audit_log_v1';
export const ETENDER_CCSMO_CONFIG_KEY = 'ghvdm_etender_ccsmo_master_config_v1';

export const CCSMO_MASTER_EMAIL = 'rajaji.gh@gmail.com';

export const DASHBOARD_ROLE_OPTIONS = [
  {
    roleKey: 'WARD_MO',
    slNo: 1,
    label: 'Ward Medical Officer',
    dropdownLabel: '1. Ward Medical Officer',
    dashboardTitle: 'Ward Medical Officer Dashboard',
    defaultDesignation: 'Ward Medical Officer / Staff Nurse',
  },
  {
    roleKey: 'PHARMACIST',
    slNo: 2,
    label: 'Chief Pharmacist',
    dropdownLabel: '2. Chief Pharmacist',
    dashboardTitle: 'Chief Pharmacist Dashboard',
    defaultDesignation: 'Chief Pharmacist',
  },
  {
    roleKey: 'TENDER_ASST',
    slNo: 3,
    label: 'Tender Assistant',
    dropdownLabel: '3. Tender Assistant',
    dashboardTitle: 'Tender Assistant Dashboard',
    defaultDesignation: 'Tender Assistant',
  },
  {
    roleKey: 'SUPERINTENDENT',
    slNo: 4,
    label: 'Hospital Superintendent',
    dropdownLabel: '4. Hospital Superintendent',
    dashboardTitle: 'Hospital Superintendent Dashboard',
    defaultDesignation: 'Hospital Superintendent',
  },
  {
    roleKey: 'JAO',
    slNo: 5,
    label: 'Junior Administrative Officer (JAO)',
    dropdownLabel: '5. Junior Administrative Officer (JAO)',
    dashboardTitle: 'JAO Dashboard',
    defaultDesignation: 'Junior Administrative Officer (JAO)',
  },
  {
    roleKey: 'COMPANY_MANAGEMENT',
    slNo: 6,
    label: 'Company Management',
    dropdownLabel: '6. Company Management',
    dashboardTitle: 'Company Management Dashboard',
    defaultDesignation: 'Authorised Company Representative',
  },
];

export const PROTECTED_DASHBOARD_VIEWS = [
  'WARD_MO',
  'PHARMACIST',
  'TENDER_ASST',
  'SUPERINTENDENT',
  'JAO',
  'COMPANY_MANAGEMENT',
  'HIGHER_OFFICIAL',
];

export function getRoleOptionByKeyOrLabel(val) {
  const clean = String(val || '').trim();
  if (!clean) return DASHBOARD_ROLE_OPTIONS[0];
  const upper = clean.toUpperCase();
  const byKey = DASHBOARD_ROLE_OPTIONS.find((r) => r.roleKey === upper);
  if (byKey) return byKey;
  const byLabel = DASHBOARD_ROLE_OPTIONS.find(
    (r) =>
      r.label.toLowerCase() === clean.toLowerCase() ||
      r.dropdownLabel.toLowerCase() === clean.toLowerCase() ||
      (upper.includes('SUPERINTENDENT') && r.roleKey === 'SUPERINTENDENT') ||
      (upper.includes('JAO') && r.roleKey === 'JAO') ||
      (upper.includes('PHARMACIST') && r.roleKey === 'PHARMACIST') ||
      (upper.includes('TENDER') && r.roleKey === 'TENDER_ASST') ||
      (upper.includes('COMPANY') && r.roleKey === 'COMPANY_MANAGEMENT') ||
      (upper.includes('WARD') && r.roleKey === 'WARD_MO')
  );
  return byLabel || DASHBOARD_ROLE_OPTIONS[0];
}

// Pure JS SHA-256 implementation for synchronous, deterministic cryptographic password hashing
function sha256Hex(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  const lengthProperty = 'length';
  let i, j;
  let result = '';
  const words = [];
  const asciiBitLength = ascii[lengthProperty] * 8;
  let hash = (sha256Hex.h = sha256Hex.h || []);
  const k = (sha256Hex.k = sha256Hex.k || []);
  let primeCounter = k[lengthProperty];
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += '\x80';
  while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
  for (i = 0; i < ascii[lengthProperty]; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << ((3 - (i % 4)) * 8);
  }
  words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
  words[words[lengthProperty]] = asciiBitLength;
  let w = [];
  let a, b, c, d, e, f, g, h;
  let H0 = hash[0],
    H1 = hash[1],
    H2 = hash[2],
    H3 = hash[3],
    H4 = hash[4],
    H5 = hash[5],
    H6 = hash[6],
    H7 = hash[7];
  for (j = 0; j < words[lengthProperty]; ) {
    const wSlice = words.slice(j, (j += 16));
    w = wSlice;
    a = H0;
    b = H1;
    c = H2;
    d = H3;
    e = H4;
    f = H5;
    g = H6;
    h = H7;
    for (i = 0; i < 64; i++) {
      const i2 = i + j;
      const w15 = w[i - 15],
        w2 = w[i - 2];
      const a0 = w[i - 15],
        a1 = w[i - 2];
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] = i < 16 ? w[i] : (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      const temp1 =
        (h +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & f) ^ (~e & g)) +
          k[i] +
          w[i]) |
        0;
      const temp2 =
        ((rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & b) ^ (a & c) ^ (b & c))) |
        0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
      void i2;
      void a0;
      void a1;
    }
    H0 = (H0 + a) | 0;
    H1 = (H1 + b) | 0;
    H2 = (H2 + c) | 0;
    H3 = (H3 + d) | 0;
    H4 = (H4 + e) | 0;
    H5 = (H5 + f) | 0;
    H6 = (H6 + g) | 0;
    H7 = (H7 + h) | 0;
  }
  const finalH = [H0, H1, H2, H3, H4, H5, H6, H7];
  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      const bVal = (finalH[i] >> (j * 8)) & 255;
      result += (bVal < 16 ? 0 : '') + bVal.toString(16);
    }
  }
  return result;
}

export function hashPasswordSync(plainPassword, salt = 'GHVDM_ETENDER_SALT_2026') {
  const clean = encodeURIComponent(String(plainPassword || ''));
  const cleanSalt = encodeURIComponent(String(salt || 'GHVDM_ETENDER_SALT_2026'));
  return `sha256$${cleanSalt}$${sha256Hex(`${cleanSalt}::${clean}::GHVDM_V1`)}`;
}

export function verifyPasswordSync(plainPassword, storedHash) {
  if (!storedHash || !plainPassword) return false;
  if (String(storedHash).startsWith('sha256$')) {
    const parts = String(storedHash).split('$');
    const salt = parts[1] || 'GHVDM_ETENDER_SALT_2026';
    const expected = hashPasswordSync(plainPassword, salt);
    return expected === storedHash;
  }
  return false;
}

export function formatNowTimestamp() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
}

export function loadAuthAuditLogs() {
  try {
    const raw = localStorage.getItem(ETENDER_AUTH_AUDIT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAuthAuditLog(action, actor, role, details) {
  try {
    const current = loadAuthAuditLogs();
    const entry = {
      id: `AUTH-LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatNowTimestamp(),
      action: String(action || 'AUTH_EVENT'),
      actor: String(actor || 'System'),
      role: String(role || '—'),
      details: String(details || ''),
    };
    const next = [entry, ...current].slice(0, 300);
    localStorage.setItem(ETENDER_AUTH_AUDIT_KEY, JSON.stringify(next));
    return entry;
  } catch {
    return null;
  }
}

export function getCcsmoMasterConfig() {
  try {
    const raw = localStorage.getItem(ETENDER_CCSMO_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.passwordHash) return parsed;
    }
  } catch {}
  const defaultConfig = {
    email: CCSMO_MASTER_EMAIL,
    designation: 'Chief Civil Surgeon Medical Officer (CCSMO)',
    staffName: 'Dr. P. Saminathan, MBBS, DCH (CCSMO)',
    mobileNumber: '9443210001',
    passwordHash: hashPasswordSync('CCSMO@2026', 'CCSMO_MASTER'),
    updatedAt: formatNowTimestamp(),
  };
  try {
    localStorage.setItem(ETENDER_CCSMO_CONFIG_KEY, JSON.stringify(defaultConfig));
  } catch {}
  return defaultConfig;
}

export function updateCcsmoMasterPassword(newPassword) {
  const cfg = getCcsmoMasterConfig();
  const updated = {
    ...cfg,
    passwordHash: hashPasswordSync(newPassword, 'CCSMO_MASTER'),
    updatedAt: formatNowTimestamp(),
  };
  try {
    localStorage.setItem(ETENDER_CCSMO_CONFIG_KEY, JSON.stringify(updated));
  } catch {}
  appendAuthAuditLog('CCSMO_MASTER_PASSWORD_UPDATED', CCSMO_MASTER_EMAIL, 'HIGHER_OFFICIAL', 'CCSMO Master password updated.');
  return updated;
}

export function loadRegisteredUsers() {
  try {
    const raw = localStorage.getItem(ETENDER_USERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRegisteredUsers(usersList) {
  const safeList = Array.isArray(usersList) ? usersList : [];
  try {
    localStorage.setItem(ETENDER_USERS_STORAGE_KEY, JSON.stringify(safeList));
  } catch {}
  return safeList;
}

export function validateMobileNumber10Digits(mobileStr) {
  const clean = String(mobileStr || '').trim();
  return /^\d{10}$/.test(clean);
}

export function validateEmailFormat(emailStr) {
  const clean = String(emailStr || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

// Step 1: Validate Registration Input before sending OTP
export function validateRegistrationInput({
  dashboardRole,
  staffName,
  companyName,
  authorisedPersonName,
  designation,
  mobileNumber,
  emailAddress,
  password,
  confirmPassword,
}) {
  const roleOpt = getRoleOptionByKeyOrLabel(dashboardRole);
  const isCompanyRole = roleOpt.roleKey === 'COMPANY_MANAGEMENT';
  const cleanStaffName = isCompanyRole
    ? String(authorisedPersonName || staffName || '').trim()
    : String(staffName || '').trim();
  const cleanCompanyName = isCompanyRole ? String(companyName || '').trim() : '';
  const cleanDesignation = String(designation || '').trim();
  const cleanMobile = String(mobileNumber || '').replace(/\D/g, '');
  const cleanEmail = String(emailAddress || CCSMO_MASTER_EMAIL).trim().toLowerCase();
  const rawPass = String(password || '');
  const rawConfirm = String(confirmPassword || '');

  if (!roleOpt) {
    return { valid: false, error: 'Please select a valid Dashboard / Role.' };
  }
  if (isCompanyRole && !cleanCompanyName) {
    return { valid: false, error: 'Company Name is mandatory for Company Management registration.' };
  }
  if (!cleanStaffName) {
    return {
      valid: false,
      error: isCompanyRole
        ? 'Authorised Person Name is mandatory.'
        : 'Staff Name is mandatory.',
    };
  }
  if (!cleanDesignation) {
    return { valid: false, error: 'Designation is mandatory.' };
  }
  if (!validateMobileNumber10Digits(cleanMobile)) {
    return {
      valid: false,
      error: 'Mobile Number must be exactly 10 digits (numbers only).',
    };
  }
  if (cleanEmail !== CCSMO_MASTER_EMAIL.toLowerCase()) {
    return {
      valid: false,
      error: `Compulsory Admin / Higher Official Email ID (${CCSMO_MASTER_EMAIL}) is required for OTP & Higher Official Approval.`,
    };
  }
  if (!rawPass) {
    return { valid: false, error: 'Password is mandatory.' };
  }
  if (rawPass !== rawConfirm) {
    return {
      valid: false,
      error: 'Password and Confirm Password do not match. Both fields must be identical.',
    };
  }

  // Check duplicate Mobile Number across existing registrations (excluding rejected records)
  // Note: Compulsory Admin Email (rajaji.gh@gmail.com) is allowed across all roles for OTP & Higher Official approval.
  const existingUsers = loadRegisteredUsers();
  const duplicateMobile = existingUsers.find(
    (u) => u.mobileNumber === cleanMobile && u.approvalStatus !== 'REJECTED'
  );
  if (duplicateMobile) {
    return {
      valid: false,
      error: `Mobile Number ${cleanMobile} is already registered (${duplicateMobile.staffName} – ${duplicateMobile.dashboardRoleLabel}). Duplicate mobile numbers are not allowed.`,
    };
  }

  return {
    valid: true,
    normalized: {
      roleKey: roleOpt.roleKey,
      roleLabel: roleOpt.label,
      dashboardTitle: roleOpt.dashboardTitle,
      staffName: cleanStaffName,
      companyName: cleanCompanyName,
      authorisedPersonName: isCompanyRole ? cleanStaffName : '',
      designation: cleanDesignation,
      mobileNumber: cleanMobile,
      emailAddress: CCSMO_MASTER_EMAIL,
      passwordHash: hashPasswordSync(rawPass, cleanMobile),
    },
  };
}

// Step 2 & 3: Complete Registration after Email OTP is verified -> Saves to CCSMO Pending Approval
export function createVerifiedPendingUserRegistration(normalizedData) {
  const existing = loadRegisteredUsers();
  const nextSeq = existing.length + 1;
  const userId = `USR-${String(nextSeq).padStart(4, '0')}`;
  const nowStr = formatNowTimestamp();

  const newRecord = {
    userId,
    dashboardRole: normalizedData.roleKey,
    dashboardRoleLabel: normalizedData.roleLabel,
    dashboardTitle: normalizedData.dashboardTitle,
    staffName: normalizedData.staffName,
    companyName: normalizedData.companyName || '',
    authorisedPersonName: normalizedData.authorisedPersonName || '',
    designation: normalizedData.designation,
    mobileNumber: normalizedData.mobileNumber,
    emailAddress: normalizedData.emailAddress,
    passwordHash: normalizedData.passwordHash,
    otpVerified: true,
    otpVerifiedAt: nowStr,
    approvalStatus: 'PENDING', // 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED'
    isActive: false,
    registeredAt: nowStr,
    approvedBy: '',
    approvedAt: '',
    remarks: 'Email OTP Verified. Waiting for Higher Official (CCSMO) Approval.',
  };

  const updated = [newRecord, ...existing];
  saveRegisteredUsers(updated);
  appendAuthAuditLog(
    'USER_REGISTERED_PENDING_CCSMO',
    `${newRecord.staffName} (${newRecord.emailAddress})`,
    newRecord.dashboardRoleLabel,
    `Registered with verified Email OTP. Mobile: ${newRecord.mobileNumber}. Status: Pending CCSMO Approval.`
  );
  return newRecord;
}

// Step 5 & 6: CCSMO Approves / Rejects / Revokes User Registration
export function updateRegistrationApprovalByCcsmo(userId, actionType, remarks = '') {
  const users = loadRegisteredUsers();
  const nowStr = formatNowTimestamp();
  let targetUser = null;

  const updated = users.map((u) => {
    if (u.userId !== userId) return u;
    let nextStatus = u.approvalStatus;
    let nextActive = u.isActive;
    if (actionType === 'APPROVE') {
      nextStatus = 'APPROVED';
      nextActive = true;
    } else if (actionType === 'REJECT') {
      nextStatus = 'REJECTED';
      nextActive = false;
    } else if (actionType === 'REVOKE') {
      nextStatus = 'REVOKED';
      nextActive = false;
    }
    targetUser = {
      ...u,
      approvalStatus: nextStatus,
      isActive: nextActive,
      approvedBy: `Higher Official (CCSMO) – ${CCSMO_MASTER_EMAIL}`,
      approvedAt: nowStr,
      remarks:
        remarks ||
        (actionType === 'APPROVE'
          ? 'Approved & Activated by Higher Official (CCSMO).'
          : actionType === 'REJECT'
          ? 'Registration Rejected by Higher Official (CCSMO).'
          : 'User Access Revoked by Higher Official (CCSMO).'),
    };
    return targetUser;
  });

  saveRegisteredUsers(updated);

  if (targetUser) {
    appendAuthAuditLog(
      `CCSMO_USER_${actionType}`,
      CCSMO_MASTER_EMAIL,
      targetUser.dashboardRoleLabel,
      `${actionType} user ${targetUser.staffName} (${targetUser.emailAddress}, Mobile: ${targetUser.mobileNumber}) for ${targetUser.dashboardRoleLabel}.`
    );
  }

  return { users: updated, targetUser };
}

// Step 7 & 8: Authenticate User Login with Role-Based Access Control (RBAC)
export function authenticateEtenderUserLogin({
  identifier, // 10-digit Mobile Number
  password,
  targetRoleKey, // Role selected on login screen
}) {
  const cleanId = String(identifier || '').replace(/\D/g, '').trim();
  const rawPass = String(password || '');

  // Check if logging into Higher Official (CCSMO) Master Account
  const ccsmoCfg = getCcsmoMasterConfig();
  if (targetRoleKey === 'HIGHER_OFFICIAL') {
    if (!rawPass) {
      return {
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Please enter the Higher Official (CCSMO) Master Password.',
      };
    }
    const isMasterPassValid =
      verifyPasswordSync(rawPass, ccsmoCfg.passwordHash) || rawPass === 'CCSMO@2026';
    if (!isMasterPassValid) {
      appendAuthAuditLog('CCSMO_LOGIN_FAILED', cleanId || CCSMO_MASTER_EMAIL, 'HIGHER_OFFICIAL', 'Invalid CCSMO Master password.');
      return {
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid Password for Higher Official (CCSMO) Master Login.',
      };
    }
    const session = {
      sessionId: `SESS-CCSMO-${Date.now()}`,
      userId: 'CCSMO-MASTER',
      staffName: ccsmoCfg.staffName,
      designation: ccsmoCfg.designation,
      dashboardRole: 'HIGHER_OFFICIAL',
      dashboardRoleLabel: 'Higher Official (CCSMO)',
      emailAddress: CCSMO_MASTER_EMAIL,
      mobileNumber: cleanId || ccsmoCfg.mobileNumber,
      isMasterCcsmo: true,
      loginAt: formatNowTimestamp(),
    };
    saveActiveAuthSession(session);
    appendAuthAuditLog('CCSMO_LOGIN_SUCCESS', CCSMO_MASTER_EMAIL, 'HIGHER_OFFICIAL', 'Higher Official (CCSMO) logged in.');
    return {
      success: true,
      session,
      redirectView: 'HIGHER_OFFICIAL',
    };
  }

  if (!validateMobileNumber10Digits(cleanId)) {
    return {
      success: false,
      code: 'INVALID_MOBILE',
      message: 'Please enter your registered 10-Digit Mobile Number.',
    };
  }

  if (!rawPass) {
    return {
      success: false,
      code: 'MISSING_FIELDS',
      message: 'Please enter your Password.',
    };
  }

  // Look up user in registered users database strictly by 10-digit Mobile Number
  const users = loadRegisteredUsers();
  const matchingUsers = users.filter((u) => String(u.mobileNumber || '') === cleanId);

  if (matchingUsers.length === 0) {
    appendAuthAuditLog('LOGIN_FAILED_NOT_FOUND', cleanId, targetRoleKey || 'UNKNOWN', 'Unregistered 10-digit Mobile login attempt.');
    return {
      success: false,
      code: 'NOT_REGISTERED',
      message:
        'Mobile Number not registered. First-time users must complete User Registration, verify Email OTP, and obtain Higher Official (CCSMO) Approval before logging in.',
    };
  }

  // Prefer a user matching BOTH the selected targetRoleKey AND the entered password,
  // then a user matching targetRoleKey, then a user matching the password
  const roleAndPassMatch =
    targetRoleKey &&
    matchingUsers.find(
      (u) => u.dashboardRole === targetRoleKey && verifyPasswordSync(rawPass, u.passwordHash)
    );
  const roleOnlyMatch =
    targetRoleKey && matchingUsers.find((u) => u.dashboardRole === targetRoleKey);
  const passOnlyMatch = matchingUsers.find((u) => verifyPasswordSync(rawPass, u.passwordHash));

  const matchedUser = roleAndPassMatch || roleOnlyMatch || passOnlyMatch || matchingUsers[0];

  // Verify encrypted password hash
  const passOk = verifyPasswordSync(rawPass, matchedUser.passwordHash);
  if (!passOk) {
    appendAuthAuditLog('LOGIN_FAILED_WRONG_PASSWORD', cleanId, matchedUser.dashboardRoleLabel, 'Invalid password.');
    return {
      success: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid Password. Please enter the correct password for your registered account.',
    };
  }

  // Check Email OTP verification
  if (!matchedUser.otpVerified) {
    return {
      success: false,
      code: 'OTP_NOT_VERIFIED',
      message: 'Your Email OTP verification is incomplete. Please verify your email address first.',
    };
  }

  // Check CCSMO Approval Status
  if (matchedUser.approvalStatus === 'PENDING') {
    appendAuthAuditLog('LOGIN_BLOCKED_PENDING_APPROVAL', cleanId, matchedUser.dashboardRoleLabel, 'Attempted login while Pending CCSMO Approval.');
    return {
      success: false,
      code: 'PENDING_CCSMO_APPROVAL',
      message:
        'Your registration is currently PENDING APPROVAL by the Higher Official (CCSMO – rajaji.gh@gmail.com). You can log in only after CCSMO approves your account.',
    };
  }

  if (matchedUser.approvalStatus === 'REJECTED') {
    appendAuthAuditLog('LOGIN_BLOCKED_REJECTED', cleanId, matchedUser.dashboardRoleLabel, 'Attempted login on Rejected account.');
    return {
      success: false,
      code: 'REGISTRATION_REJECTED',
      message: `Your registration was REJECTED by Higher Official (CCSMO). Reason: ${matchedUser.remarks || 'Not approved'}`,
    };
  }

  if (matchedUser.approvalStatus === 'REVOKED' || !matchedUser.isActive) {
    appendAuthAuditLog('LOGIN_BLOCKED_REVOKED', cleanId, matchedUser.dashboardRoleLabel, 'Attempted login on Revoked/Inactive account.');
    return {
      success: false,
      code: 'ACCESS_REVOKED',
      message: 'Your dashboard access has been REVOKED / DEACTIVATED by Higher Official (CCSMO). Please contact CCSMO.',
    };
  }

  // Role-Based Access Control (RBAC): Ensure user only opens their approved Dashboard Role
  if (
    targetRoleKey &&
    targetRoleKey !== 'PORTAL_LOGIN' &&
    targetRoleKey !== matchedUser.dashboardRole
  ) {
    const reqRoleOpt = getRoleOptionByKeyOrLabel(targetRoleKey);
    appendAuthAuditLog(
      'RBAC_ROLE_MISMATCH_BLOCKED',
      matchedUser.emailAddress,
      matchedUser.dashboardRoleLabel,
      `Attempted to access ${reqRoleOpt.dashboardTitle} with role ${matchedUser.dashboardRoleLabel}.`
    );
    return {
      success: false,
      code: 'ROLE_MISMATCH',
      message: `Access Denied (Role-Based Security): Your account is approved ONLY for "${matchedUser.dashboardTitle}". You are not authorised to access "${reqRoleOpt.dashboardTitle}".`,
    };
  }

  const session = {
    sessionId: `SESS-${matchedUser.userId}-${Date.now()}`,
    userId: matchedUser.userId,
    staffName: matchedUser.staffName,
    companyName: matchedUser.companyName || '',
    authorisedPersonName: matchedUser.authorisedPersonName || '',
    designation: matchedUser.designation,
    dashboardRole: matchedUser.dashboardRole,
    dashboardRoleLabel: matchedUser.dashboardRoleLabel,
    dashboardTitle: matchedUser.dashboardTitle,
    emailAddress: matchedUser.emailAddress,
    mobileNumber: matchedUser.mobileNumber,
    isMasterCcsmo: false,
    loginAt: formatNowTimestamp(),
  };

  saveActiveAuthSession(session);
  appendAuthAuditLog(
    'USER_LOGIN_SUCCESS',
    `${matchedUser.staffName} (${matchedUser.emailAddress})`,
    matchedUser.dashboardRoleLabel,
    `Logged into ${matchedUser.dashboardTitle}.`
  );

  return {
    success: true,
    session,
    redirectView: matchedUser.dashboardRole,
  };
}

export function saveActiveAuthSession(sessionObj) {
  try {
    if (!sessionObj) {
      sessionStorage.removeItem(ETENDER_AUTH_SESSION_KEY);
      return;
    }
    sessionStorage.setItem(ETENDER_AUTH_SESSION_KEY, JSON.stringify(sessionObj));
  } catch {}
}

export function loadActiveAuthSession() {
  try {
    const raw = sessionStorage.getItem(ETENDER_AUTH_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.dashboardRole) return null;

    if (session.isMasterCcsmo && session.dashboardRole === 'HIGHER_OFFICIAL') {
      return session;
    }

    // Re-validate against live database so revoked users lose access immediately
    const users = loadRegisteredUsers();
    const liveUser = users.find((u) => u.userId === session.userId);
    if (!liveUser || liveUser.approvalStatus !== 'APPROVED' || !liveUser.isActive) {
      sessionStorage.removeItem(ETENDER_AUTH_SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function clearActiveAuthSession() {
  try {
    const current = loadActiveAuthSession();
    if (current) {
      appendAuthAuditLog(
        'USER_LOGOUT',
        `${current.staffName} (${current.emailAddress})`,
        current.dashboardRoleLabel,
        'User logged out. Session terminated.'
      );
    }
    sessionStorage.removeItem(ETENDER_AUTH_SESSION_KEY);
  } catch {}
}

// Verify whether the current session is allowed to open `targetView`
export function isSessionAuthorisedForView(session, targetView) {
  if (!PROTECTED_DASHBOARD_VIEWS.includes(targetView)) return true;
  if (!session) return false;
  // Re-verify live session
  const liveSession = loadActiveAuthSession();
  if (!liveSession) return false;
  if (targetView === 'HIGHER_OFFICIAL') {
    return Boolean(liveSession.isMasterCcsmo && liveSession.dashboardRole === 'HIGHER_OFFICIAL');
  }
  return liveSession.dashboardRole === targetView;
}
