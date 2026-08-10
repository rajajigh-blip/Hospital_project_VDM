import React, { useState, useEffect } from 'react';
import { useDialog } from '../../components/DialogContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const OsWorkspace = ({ username, letters, fetchLetters }) => {
  const { showToast, showConfirm } = useDialog();
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [activeTab, setActiveTab] = useState('letters');
  const [pendingUsers, setPendingUsers] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [loadingApprovals, setLoadingApprovals] = useState(false);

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

  const handleApprove = async (userId, uname) => {
    const confirmed = await showConfirm('Approve User', `Approve registration for "${uname}"?`);
    if (!confirmed) return;
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/approve-user/${userId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) { showToast(`"${uname}" approved successfully`, 'success'); fetchPendingApprovals(); }
      else showToast(data.message || 'Approval failed', 'error');
    } catch { showToast('Connection error', 'error'); }
  };

  const handleReject = async (userId, uname) => {
    const reason = rejectReasons[userId]?.trim();
    if (!reason) { showToast('Please enter a rejection reason first', 'error'); return; }
    const confirmed = await showConfirm('Reject User', `Reject "${uname}" with reason: "${reason}"?`);
    if (!confirmed) return;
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

  const handleForwardToAssistant = async (assistant) => {
    if (selectedLetters.length === 0) return;
    const confirmed = await showConfirm('Assign Assistant', `Assign ${selectedLetters.length} letter(s) to ${assistant}?`);
    if (!confirmed) return;
    try {
      const token = localStorage.getItem('lettersToken');
      for (let id of selectedLetters) {
        const res = await fetch(`${API_BASE_URL}/api/letters/${id}/assign`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ assignedAssistant: assistant, username, remarks: 'Assigned by OS' })
        });
        if (res.status === 403) { showToast('Access denied — only OS can assign letters', 'error'); return; }
      }
      showToast(`Assigned to ${assistant}`, 'success');
      setSelectedLetters([]);
      fetchLetters();
    } catch { showToast('Error assigning', 'error'); }
  };

  const toggleSelect = (id) => {
    setSelectedLetters(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const pendingLetters = letters.filter(l => l.status === 'OS_REVIEW');

  return (
    <div className="workspace-container">

      {/* ── Tab Navigation ── */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0' }}>
        <button
          onClick={() => setActiveTab('letters')}
          style={{
            padding: '0.6rem 1.2rem', border: 'none', background: 'none', cursor: 'pointer',
            borderBottom: activeTab === 'letters' ? '3px solid #3b82f6' : '3px solid transparent',
            color: activeTab === 'letters' ? '#3b82f6' : '#64748b',
            fontWeight: activeTab === 'letters' ? '700' : '400', fontSize: '0.95rem'
          }}
        >
          📄 Letter Review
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

      {/* ── LETTER REVIEW TAB ── */}
      {activeTab === 'letters' && (
        <>
          <h2>OS Review Workspace</h2>
          <div className="table-wrapper">
            <div className="table-toolbar">
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button className="btn btn-primary btn-small" onClick={() => handleForwardToAssistant('ASSISTANT_A1')} disabled={selectedLetters.length === 0}>Forward to A1</button>
                <button className="btn btn-primary btn-small" onClick={() => handleForwardToAssistant('ASSISTANT_A2')} disabled={selectedLetters.length === 0}>Forward to A2</button>
                <button className="btn btn-primary btn-small" onClick={() => handleForwardToAssistant('ASSISTANT_A3')} disabled={selectedLetters.length === 0}>Forward to A3</button>
                <button className="btn btn-danger btn-small"  onClick={() => showToast('Return flow not fully implemented in UI', 'warning')}>Return to Clerk</button>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Letter No</th>
                  <th>Received Date</th>
                  <th>Sender Address</th>
                  <th>Subject</th>
                  <th>Ref No</th>
                  <th>Sender Date</th>
                  <th>Letter</th>
                  <th>Photo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingLetters.map(l => (
                  <tr key={l.id}>
                    <td><input type="checkbox" checked={selectedLetters.includes(l.id)} onChange={() => toggleSelect(l.id)} /></td>
                    <td><strong>{l.letterNo || '-'}</strong></td>
                    <td>{l.date || '-'}</td>
                    <td>{l.receivedFromAddress || '-'}</td>
                    <td>{l.subject || '-'}</td>
                    <td>{l.referenceNo || '-'}</td>
                    <td>{l.referenceDate || '-'}</td>
                    <td>{l.uploadedFileUrl ? <a href={`${API_BASE_URL}${l.uploadedFileUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a> : '-'}</td>
                    <td>{l.photoUrl ? <a href={`${API_BASE_URL}${l.photoUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a> : '-'}</td>
                    <td><span className="status-badge status-pending">OS Review</span></td>
                  </tr>
                ))}
                {pendingLetters.length === 0 && (
                  <tr><td colSpan="10" className="text-center">No letters waiting for OS Review.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── PENDING APPROVALS TAB ── */}
      {activeTab === 'approvals' && (
        <>
          <h2>Pending Registration Approvals</h2>
          <p style={{ color: '#64748b', marginBottom: '1rem', fontSize: '0.9rem' }}>
            You can approve/reject registrations for: <strong>CLERK, ASSISTANT A1/A2/A3, FORWARDER, DISPATCHER</strong>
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
                      <td>
                        <span className="status-badge" style={{ background: '#dbeafe', color: '#1e40af' }}>{u.role}</span>
                      </td>
                      <td>{u.section || '-'}</td>
                      <td>{u.email || '-'}</td>
                      <td>{u.phone || '-'}</td>
                      <td style={{ fontSize: '0.82rem' }}>
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '-'}
                      </td>
                      <td>
                        <input
                          type="text"
                          placeholder="Required to reject"
                          value={rejectReasons[u.id] || ''}
                          onChange={e => setRejectReasons(prev => ({ ...prev, [u.id]: e.target.value }))}
                          style={{
                            width: '160px', padding: '0.3rem 0.5rem',
                            border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.83rem'
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            className="btn btn-primary btn-small"
                            style={{ background: '#10b981', border: 'none' }}
                            onClick={() => handleApprove(u.id, u.username)}
                          >
                            ✅ Approve
                          </button>
                          <button
                            className="btn btn-danger btn-small"
                            onClick={() => handleReject(u.id, u.username)}
                          >
                            ❌ Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {pendingUsers.length === 0 && (
                    <tr><td colSpan="9" className="text-center" style={{ color: '#64748b' }}>No pending registrations at this time.</td></tr>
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

export default OsWorkspace;
