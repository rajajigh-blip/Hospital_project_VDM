import React, { useState } from 'react';
import { useDialog } from '../../components/DialogContext';
import { jsPDF } from 'jspdf';
import { Printer, Mail } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const DispatchWorkspace = ({ username, role, letters, fetchLetters }) => {
  const { showToast } = useDialog();
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [reply, setReply] = useState(null);
  
  const [dispatchData, setDispatchData] = useState({
    mode: 'Normal Post',
    receiver: '',
    trackingNo: ''
  });

  const pendingLetters = letters.filter(l => {
    if (l.status !== 'DISPATCH_PENDING') return false;
    if (!role || role === 'ALL' || role === 'DISPATCHER' || role === 'FORWARDER') return true;
    return l.assignedAssistant === role;
  });

  const handleFetchReply = async (letter) => {
    try {
      const token = localStorage.getItem('lettersToken');
      const res = await fetch(`${API_BASE_URL}/api/letters/${letter.id}/reply`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (data.success && data.data) {
        setReply(data.data);
        setSelectedLetter(letter);
        setDispatchData(prev => ({ ...prev, receiver: data.data.receiverAddress }));
      }
    } catch (e) {
      showToast('Error connecting', 'error');
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const dateStr = new Date().toLocaleDateString();
    if (reply.templateModel === 'MODEL_1' || !reply.templateModel) {
      doc.setFontSize(18);
      doc.text("Government Hospital", 105, 20, null, null, "center");
      doc.setFontSize(12);
      doc.text(`Sender: ${reply.senderAddress || 'Government Hospital, City'}`, 20, 40);
      doc.text(`Receiver: ${reply.receiverAddress}`, 120, 40);
      doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}     Date: ${dateStr}`, 105, 60, null, null, "center");
      doc.setFont(undefined, 'bold');
      doc.text(`Subject: ${reply.subject}`, 20, 80);
      doc.setFont(undefined, 'normal');
      doc.text(`Reference: ${reply.reference || '-'}`, 20, 90);
      doc.text(reply.bodyContent, 20, 110, { maxWidth: 170 });
      doc.text("Signature", 150, 200);
      doc.text(reply.section, 150, 210);
    } else if (reply.templateModel === 'MODEL_2') {
      doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}`, 20, 30);
      doc.text(`Date: ${dateStr}`, 150, 30);
      doc.setFont(undefined, 'bold');
      doc.text(`Subject: ${reply.subject}`, 20, 50);
      doc.setFont(undefined, 'normal');
      doc.text(`Reference: ${reply.reference || '-'}`, 20, 60);
      doc.text(reply.bodyContent, 20, 80, { maxWidth: 170 });
      doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 180);
      doc.text("Signature", 150, 200);
      doc.text(reply.section, 150, 210);
    } else {
      doc.text(`Sender:\n${reply.senderAddress || 'Government Hospital, City'}`, 20, 30);
      doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 60);
      doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}\nDate: ${dateStr}`, 150, 40);
      doc.setFont(undefined, 'bold');
      doc.text(`Subject: ${reply.subject}`, 20, 90);
      doc.setFont(undefined, 'normal');
      doc.text(`Reference: ${reply.reference || '-'}`, 20, 100);
      doc.text(reply.bodyContent, 20, 120, { maxWidth: 170 });
      doc.text("Signature", 150, 200);
      doc.text(reply.section, 150, 210);
    }

    doc.save(`Dispatch_${selectedLetter.letterNo.replace(/\//g, '-')}.pdf`);
    showToast('PDF Generated successfully!', 'success');
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('lettersToken');
      
      // Generate PDF Blob
      const doc = new jsPDF();
      const dateStr = new Date().toLocaleDateString();
      if (reply.templateModel === 'MODEL_1' || !reply.templateModel) {
        doc.setFontSize(18);
        doc.text("Government Hospital", 105, 20, null, null, "center");
        doc.setFontSize(12);
        doc.text(`Sender: ${reply.senderAddress || 'Government Hospital, City'}`, 20, 40);
        doc.text(`Receiver: ${reply.receiverAddress}`, 120, 40);
        doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}     Date: ${dateStr}`, 105, 60, null, null, "center");
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 80);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 90);
        doc.text(reply.bodyContent, 20, 110, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(reply.section, 150, 210);
      } else if (reply.templateModel === 'MODEL_2') {
        doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}`, 20, 30);
        doc.text(`Date: ${dateStr}`, 150, 30);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 50);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 60);
        doc.text(reply.bodyContent, 20, 80, { maxWidth: 170 });
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 180);
        doc.text("Signature", 150, 200);
        doc.text(reply.section, 150, 210);
      } else {
        doc.text(`Sender:\n${reply.senderAddress || 'Government Hospital, City'}`, 20, 30);
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 60);
        doc.text(`R.No: ${reply.rNo || 'Auto-Gen'}\nDate: ${dateStr}`, 150, 40);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 90);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 100);
        doc.text(reply.bodyContent, 20, 120, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(reply.section, 150, 210);
      }

      const pdfBlob = doc.output('blob');

      const formData = new FormData();
      formData.append('mode', dispatchData.mode);
      formData.append('receiver', dispatchData.receiver);
      formData.append('trackingNo', dispatchData.trackingNo);
      formData.append('username', username);
      formData.append('pdf', pdfBlob, 'dispatch.pdf');

      await fetch(`${API_BASE_URL}/api/letters/${selectedLetter.id}/dispatch`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      showToast('Letter formally dispatched and emails sent!', 'success');
      setSelectedLetter(null);
      setReply(null);
      fetchLetters();
    } catch (err) {
      showToast('Error dispatching', 'error');
    }
  };

  if (selectedLetter && reply) {
    return (
      <div className="workspace-container form-card">
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <h2>Dispatch Letter: {selectedLetter.letterNo}</h2>
          <button className="btn btn-primary" onClick={generatePDF}><Printer size={16} style={{marginRight:'0.5rem'}}/> Print / Download PDF</button>
        </div>

        <form onSubmit={handleDispatch} style={{marginTop: '2rem'}}>
          <div className="form-group">
            <label>Mode of Dispatch</label>
            <select value={dispatchData.mode} onChange={e => setDispatchData({...dispatchData, mode: e.target.value})}>
              <option>Normal Post</option>
              <option>Registered Post</option>
              <option>Speed Post</option>
              <option>By Hand</option>
              <option>Email Only</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>Receiver Details</label>
            <textarea rows="3" value={dispatchData.receiver} onChange={e => setDispatchData({...dispatchData, receiver: e.target.value})}></textarea>
          </div>

          <div className="form-group">
            <label>Tracking No (If applicable)</label>
            <input type="text" value={dispatchData.trackingNo} onChange={e => setDispatchData({...dispatchData, trackingNo: e.target.value})} />
          </div>

          {reply.emailCopies && reply.emailCopies.length > 0 && (
            <div style={{background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem'}}>
              <h4><Mail size={16} style={{marginRight: '0.5rem', display: 'inline'}} /> Emails to Send</h4>
              <ul style={{marginTop: '0.5rem', paddingLeft: '1.5rem'}}>
                {reply.emailCopies.map((ec, idx) => (
                  <li key={idx}><strong>{ec.name}</strong> ({ec.designation}) - {ec.email}</li>
                ))}
              </ul>
              <p style={{fontSize: '0.85rem', color: '#64748b', marginTop: '0.5rem'}}>* PDF will be generated and automatically sent to these addresses on dispatch.</p>
            </div>
          )}

          <div style={{display: 'flex', gap: '1rem'}}>
            <button type="submit" className="btn btn-primary">Complete Dispatch</button>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedLetter(null)}>Cancel</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="workspace-container">
      <h2>Dispatch Workspace - Post MO Approval</h2>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Letter No (GH Vdm Letter Number)</th>
              <th>Received Date</th>
              <th>Sender Address</th>
              <th>Subject</th>
              <th>Sender Reference No</th>
              <th>Sender Date</th>
              <th>Letter Upload</th>
              <th>Damage Photo Upload</th>
              <th>File Available Now</th>
              <th>Current Status</th>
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
                <td>
                  {l.uploadedFileUrl ? (
                    <a href={`${API_BASE_URL}${l.uploadedFileUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a>
                  ) : '-'}
                </td>
                <td>
                  {l.photoUrl ? (
                    <a href={`${API_BASE_URL}${l.photoUrl}`} target="_blank" rel="noreferrer" className="btn btn-small">View</a>
                  ) : '-'}
                </td>
                <td><span className="status-badge" style={{background: '#f1f5f9', color: '#475569'}}>MO</span></td>
                <td><span className="status-badge" style={{background: '#fef08a', color: '#854d0e'}}>Dispatch Pending</span></td>
                <td>
                  <button className="btn btn-primary btn-small" onClick={() => handleFetchReply(l)}>Print & Dispatch</button>
                </td>
              </tr>
            ))}
            {pendingLetters.length === 0 && (
              <tr><td colSpan="11" className="text-center">No letters waiting for dispatch in your queue.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DispatchWorkspace;
