import React, { useState, useEffect } from 'react';
import { useDialog } from '../../components/DialogContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const MoWorkspace = ({ username, letters, fetchLetters }) => {
  const { showToast, showAlert } = useDialog();
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [reply, setReply] = useState(null);
  const [remarks, setRemarks] = useState('');

  // ── Pending Approvals for OS registrations ──
  const [activeTab, setActiveTab] = useState('letters');
  const [pendingUsers, setPendingUsers] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [loadingApprovals, setLoadingApprovals] = useState(false);

  const pendingLetters = letters.filter(l => l.status === 'MO_APPROVAL');

  const fetchPendingApprovals = async () => {
    setLoadingApprovals(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/pending-approvals`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setPendingUsers(data.data);
      else showToast(data.message || 'Failed to load approvals', 'error');
    } catch {
      showToast('Connection error loading approvals', 'error');
    } finally {
      setLoadingApprovals(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'approvals') fetchPendingApprovals();
  }, [activeTab]);

  const handleApproveUser = async (userId, uname) => {
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/approve-user/${userId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) { showToast(`"${uname}" approved — they can now login`, 'success'); fetchPendingApprovals(); }
      else showToast(data.message || 'Approval failed', 'error');
    } catch { showToast('Connection error', 'error'); }
  };

  const handleRejectUser = async (userId, uname) => {
    const reason = rejectReasons[userId]?.trim();
    if (!reason) { showToast('Please enter a rejection reason first', 'error'); return; }
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/reject-user/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ reason })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`"${uname}" rejected`, 'success');
        setRejectReasons(prev => { const n = {...prev}; delete n[userId]; return n; });
        fetchPendingApprovals();
      } else showToast(data.message || 'Rejection failed', 'error');
    } catch { showToast('Connection error', 'error'); }
  };

  const handleFetchReply = async (letter) => {
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/${letter.id}/reply`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 403) { showToast('Access denied — only MO can review drafts', 'error'); return; }
      const data = await res.json();
      if (data.success && data.data) {
        setReply(data.data);
        setSelectedLetter(letter);
      } else {
        showToast('Could not fetch draft details', 'error');
      }
    } catch (e) {
      showToast('Error connecting', 'error');
    }
  };

  const handleAction = async (approved) => {
    if (!approved && !remarks.trim()) {
      showToast('Please enter reasons for return/rejection', 'error');
      return;
    }
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/${selectedLetter.id}/approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ moRemarks: remarks, approved, username })
      });
      if (res.status === 403) { showToast('Access denied — only MO can approve letters', 'error'); return; }
      showToast(approved ? '✅ Approved for Dispatch' : '↩️ Returned for Correction', 'success');
      setSelectedLetter(null);
      setReply(null);
      setRemarks('');
      fetchLetters();
    } catch (e) {
      showToast('Error processing request', 'error');
    }
  };

  // ── Review Draft View ──
  if (selectedLetter && reply) {
    return (
      <div className="workspace-container form-card">
        <h2>Review Draft Reply</h2>
        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
          <p><strong>Letter No:</strong> {selectedLetter.letterNo}</p>
          <p><strong>Receiver:</strong> {reply.receiverAddress}</p>
          <p><strong>Subject:</strong> {reply.subject}</p>
          <p><strong>Body:</strong> <span style={{ whiteSpace: 'pre-wrap' }}>{reply.bodyContent}</span></p>
          <p><strong>Letter Format:</strong> {reply.templateModel ? reply.templateModel.replace('_', ' ') : 'MODEL 1'}</p>
          <p><strong>Prepared By:</strong> {reply.section}</p>
        </div>

        <div className="form-group">
          <label>MO Remarks / Instructions (Required for Return)</label>
          <textarea rows="3" value={remarks} onChange={e => setRemarks(e.target.value)}></textarea>
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn btn-primary" style={{ background: '#10b981' }} onClick={() => handleAction(true)}>✅ Approve</button>
          <button className="btn btn-danger" onClick={() => handleAction(false)}>↩️ Return for Correction</button>
          <button className="btn btn-secondary" onClick={() => setSelectedLetter(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-container">

      {/* ── Tab Navigation ── */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid #e2e8f0' }}>
        <button
          onClick={() => setActiveTab('letters')}
          style={{
            padding: '0.6rem 1.2rem', border: 'none', background: 'none', cursor: 'pointer',
            borderBottom: activeTab === 'letters' ? '3px solid #3b82f6' : '3px solid transparent',
            color: activeTab === 'letters' ? '#3b82f6' : '#64748b',
            fontWeight: activeTab === 'letters' ? '700' : '400', fontSize: '0.95rem'
          }}
        >
          📄 Letter Approvals
        </button>
        <button
          onClick={() => setActiveTab('approvals')}
          style={{
            padding: '0.6rem 1.2rem', border: 'none', background: 'none', cursor: 'pointer',
            borderBottom: activeTab === 'approvals' ? '3px solid #3b82f6' : '3px solid transparent',
            color: activeTab === 'approvals' ? '#3b82f6' : '#64748b',
            fontWeight: activeTab === 'approvals' ? '700' : '400', fontSize: '0.95rem',
            display: 'flex', alignItems: 'center', gap: '0.4rem'
          }}
        >
          👤 Pending Approvals
          {pendingUsers.length > 0 && (
            <span style={{
              background: '#ef4444', color: 'white', borderRadius: '999px',
              padding: '0 6px', fontSize: '0.72rem', fontWeight: '700'
            }}>
              {pendingUsers.length}
            </span>
          )}
        </button>
      </div>

      {/* ── LETTER APPROVALS TAB ── */}
      {activeTab === 'letters' && (
        <>
          <h2>MO Workspace — Final Approvals</h2>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Letter No</th>
                  <th>Received Date</th>
                  <th>Sender Address</th>
                  <th>Subject</th>
                  <th>Ref No</th>
                  <th>Sender Date</th>
                  <th>Letter</th>
                  <th>Photo</th>
                  <th>Prepared By</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pendingLetters.map(l => (
                  <tr key={l.id}>
                    <td><strong>{l.letterNo || '-'}</strong></td>
                    <td>{l.date || '-'}</td>
                    <td>{l.receivedFromAddress || '-'}</td>
                    <td>{l.subject || '-'}</td>
                    <td>{l.referenceNo || '-'}</td>
                    <td>{l.referenceDate || '-'}</td>
                    <td>{l.uploadedFileUrl ? <a href={`${API_BASE_URL}${l.uploadedFileUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a> : '-'}</td>
                    <td>{l.photoUrl ? <a href={`${API_BASE_URL}${l.photoUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a> : '-'}</td>
                    <td><span className="status-badge" style={{ background: '#f1f5f9', color: '#475569' }}>{l.assignedAssistant || 'Assistant'}</span></td>
                    <td><span className="status-badge status-pending">MO Approval Pending</span></td>
                    <td><button className="btn btn-primary btn-small" onClick={() => handleFetchReply(l)}>Review Draft</button></td>
                  </tr>
                ))}
                {pendingLetters.length === 0 && (
                  <tr><td colSpan="11" className="text-center">No letters pending MO approval.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── PENDING APPROVALS TAB (OS registrations) ── */}
      {activeTab === 'approvals' && (
        <>
          <h2>Pending OS Registration Approvals</h2>
          <p style={{ color: '#64748b', marginBottom: '1rem', fontSize: '0.9rem' }}>
            You can approve/reject registrations for: <strong>OS (Office Superintendent)</strong>
          </p>
          {loadingApprovals ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading pending approvals...</div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Full Name</th>
                    <th>Role</th>
                    <th>Section</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Registered</th>
                    <th>Rejection Reason</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUsers.map(u => (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong></td>
                      <td>{u.name || '-'}</td>
                      <td><span className="status-badge" style={{ background: '#fef3c7', color: '#92400e' }}>{u.role}</span></td>
                      <td>{u.section || '-'}</td>
                      <td>{u.email || '-'}</td>
                      <td>{u.phone || '-'}</td>
                      <td style={{ fontSize: '0.82rem' }}>{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '-'}</td>
                      <td>
                        <input
                          type="text"
                          placeholder="Required to reject"
                          value={rejectReasons[u.id] || ''}
                          onChange={e => setRejectReasons(prev => ({ ...prev, [u.id]: e.target.value }))}
                          style={{ width: '160px', padding: '0.3rem 0.5rem', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.83rem' }}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button className="btn btn-primary btn-small" style={{ background: '#10b981', border: 'none' }} onClick={() => handleApproveUser(u.id, u.username)}>✅ Approve</button>
                          <button className="btn btn-danger btn-small" onClick={() => handleRejectUser(u.id, u.username)}>❌ Reject</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {pendingUsers.length === 0 && (
                    <tr><td colSpan="9" className="text-center" style={{ color: '#64748b' }}>No pending OS registrations.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MoWorkspace;
