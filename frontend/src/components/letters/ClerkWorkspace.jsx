import React, { useState } from 'react';
import { Upload, FileText, CheckCircle2 } from 'lucide-react';
import { useDialog } from '../../components/DialogContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const ClerkWorkspace = ({ username, letters, fetchLetters }) => {
  const { showToast, showConfirm } = useDialog();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('new');
  const [selectedLetters, setSelectedLetters] = useState([]);

  const [isManualEntry, setIsManualEntry] = useState(false);
  const [letterPrefix] = useState(`${new Date().getFullYear()}/`);
  const [letterSerial, setLetterSerial] = useState('');

  const [formData, setFormData] = useState({
    letterNo: '',
    date: '',
    receivedFromAddress: '',
    subject: '',
    referenceNo: '',
    referenceDate: '',
    remarks: '',
    receiverAddress: '',
    copyToAddress: '',
    suggestedDepartment: '',
    letterType: '',
    priority: '',
    suggestedReplyDraft: ''
  });
  const [file, setFile] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const handleDateBlur = (field) => (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (!val || val.length < 5) return;
    
    let d, m, y;
    const isFive = val.length === 5;
    const isSeven = val.length === 7;

    if (val.length === 8) {
      d = val.substring(0, 2);
      m = val.substring(2, 4);
      y = val.substring(4);
    } else if (isSeven) {
      d = `0${val.substring(0, 1)}`;
      m = val.substring(1, 3);
      y = val.substring(3);
    } else {
      d = isFive ? `0${val.substring(0, 1)}` : val.substring(0, 2);
      m = isFive ? val.substring(1, 3) : val.substring(2, 4);
      const yearPart = isFive ? val.substring(3) : val.substring(4);
      y = `20${yearPart}`;
    }
    
    setFormData(prev => ({...prev, [field]: `${d}-${m}-${y}`}));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.subject || !file) {
      showToast('Subject and File are required', 'error');
      return;
    }

    setIsSubmitting(true);
    const data = new FormData();
    if (isManualEntry) {
      const manualLetterNo = letterSerial ? `${letterPrefix}${letterSerial}` : '';
      if (manualLetterNo) data.append('letterNo', manualLetterNo);
      if (formData.date) data.append('date', formData.date); // Expected format DD-MM-YYYY
    }
    data.append('receivedFromAddress', formData.receivedFromAddress);
    data.append('subject', formData.subject);
    data.append('referenceNo', formData.referenceNo);
    data.append('referenceDate', formData.referenceDate);
    data.append('remarks', formData.remarks);
    data.append('receiverAddress', formData.receiverAddress);
    data.append('copyToAddress', formData.copyToAddress);
    data.append('suggestedDepartment', formData.suggestedDepartment);
    data.append('letterType', formData.letterType);
    data.append('priority', formData.priority);
    data.append('suggestedReplyDraft', formData.suggestedReplyDraft);
    data.append('username', username);
    if (file) data.append('file', file);
    if (photo) data.append('photo', photo);

    try {
      const token = localStorage.getItem('lettersToken');
      const response = await fetch(`${API_BASE_URL}/api/letters/create`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: data
      });
      const resData = await response.json();
      if (resData.success) {
        showToast(`Created successfully. Letter No: ${resData.data.letterNo}`, 'success');
        setFormData({ letterNo: '', date: '', receivedFromAddress: '', subject: '', referenceNo: '', referenceDate: '', remarks: '' });
        setIsManualEntry(false);
        setLetterSerial('');
        setFile(null);
        setPhoto(null);
        fetchLetters();
        setActiveTab('list');
      } else {
        showToast(resData.message || 'Failed to create', 'error');
      }
    } catch (err) {
      showToast('Connection error', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForwardToOs = async () => {
    if (selectedLetters.length === 0) return;
    const confirmed = await showConfirm('Forward to OS', `Are you sure you want to forward ${selectedLetters.length} letter(s) to OS?`);
    if (!confirmed) return;

    try {
      const token = localStorage.getItem('lettersToken');
      for (let id of selectedLetters) {
        await fetch(`${API_BASE_URL}/api/letters/${id}/forward-os`, {
          method: 'PATCH',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ username })
        });
      }
      showToast('Successfully forwarded to OS', 'success');
      setSelectedLetters([]);
      fetchLetters();
    } catch (err) {
      showToast('Error forwarding', 'error');
    }
  };

  const toggleSelect = (id) => {
    setSelectedLetters(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const toggleSelectAll = (filtered) => {
    if (selectedLetters.length === filtered.length) {
      setSelectedLetters([]);
    } else {
      setSelectedLetters(filtered.map(l => l.id));
    }
  };

  const pendingLetters = letters.filter(l => l.status === 'ENTRY');

  const handleAiRead = async () => {
    if (!file) {
      showToast('Please upload a letter first', 'error');
      return;
    }
    setIsAiLoading(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const formDataUpload = new FormData();
      formDataUpload.append('file', file);
      
      const response = await fetch(`${API_BASE_URL}/api/letters/ai-ocr-read`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formDataUpload
      });
      const resData = await response.json();
      if (resData.success && resData.data) {
        setFormData(prev => ({
          ...prev,
          receivedFromAddress: resData.data.senderAddress || prev.receivedFromAddress,
          subject: resData.data.subject || prev.subject,
          referenceNo: resData.data.referenceNo || prev.referenceNo,
          referenceDate: resData.data.referenceDate || prev.referenceDate,
          receiverAddress: resData.data.receiverAddress || prev.receiverAddress,
          copyToAddress: resData.data.copyToAddress || prev.copyToAddress,
          remarks: resData.data.remarks || prev.remarks,
          suggestedDepartment: resData.data.suggestedDepartment || prev.suggestedDepartment,
          letterType: resData.data.letterType || prev.letterType,
          priority: resData.data.priority || prev.priority
        }));
        showToast('AI automatically filled the details!', 'success');
      } else {
        showToast('AI could not extract data properly.', 'error');
      }
    } catch (err) {
      showToast('AI Connection error', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="workspace-container" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Top Section: Form */}
      <div className="form-card">
        <h2>Create New Entry</h2>
        
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
          <p className="text-muted"><strong>Letter No</strong> and <strong>Received Date</strong> will be auto-generated.</p>
          <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', background: '#f1f5f9', padding: '0.5rem 1rem', borderRadius: '4px'}}>
            <input 
              type="checkbox" 
              checked={isManualEntry} 
              onChange={e => setIsManualEntry(e.target.checked)} 
            />
            <strong>Manual Entry/Edit</strong>
          </label>
        </div>

        <form onSubmit={handleSubmit}>
          
          <div className="form-group" style={{background: '#e0f2fe', padding: '1rem', borderRadius: '8px', border: '1px solid #7dd3fc', marginBottom: '1.5rem'}}>
            <label style={{color: '#0369a1', fontWeight: 'bold'}}>1. Letter Upload (PDF) - Primary Source</label>
            <div style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
              <div className="file-input-wrapper" style={{flex: 1, background: 'white'}}>
                <input type="file" onChange={e => setFile(e.target.files[0])} accept=".pdf,application/pdf" />
                <Upload size={16} />
              </div>
              <button type="button" className="btn btn-primary" onClick={handleAiRead} >
                {isAiLoading ? 'Scanning...' : '⚡ AI Read & Fill'}
              </button>
            </div>
            <p style={{fontSize: '0.8rem', color: '#0ea5e9', marginTop: '0.5rem'}}>* Upload a letter and use AI to automatically extract and fill the fields below.</p>
          </div>

          <div className="form-group" style={{marginBottom: '2rem'}}>
            <label>2. Damage Photo/File Upload (PDF) (Optional)</label>
            <div className="file-input-wrapper">
              <input type="file" onChange={e => setPhoto(e.target.files[0])} accept=".pdf,application/pdf" />
              <Upload size={16} />
            </div>
          </div>

          <hr style={{margin: '2rem 0', borderColor: '#e2e8f0'}}/>

          {isManualEntry && (
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid #e2e8f0'}}>
              <div className="form-group" style={{marginBottom: 0}}>
                <label>Letter No (GH Vdm Letter Number)</label>
                <div style={{display: 'flex'}}>
                  <span style={{
                    padding: '0.75rem 1rem', 
                    background: '#f1f5f9', 
                    border: '1px solid #dfe1e6', 
                    borderRight: 'none', 
                    borderRadius: '0.5rem 0 0 0.5rem', 
                    color: '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    fontWeight: '500'
                  }}>
                    {letterPrefix}
                  </span>
                  <input 
                    type="text" 
                    value={letterSerial} 
                    onChange={e => setLetterSerial(e.target.value)} 
                    placeholder="e.g. 1234"
                    style={{borderRadius: '0 0.5rem 0.5rem 0', flex: 1}}
                  />
                </div>
              </div>
              <div className="form-group" style={{marginBottom: 0}}>
                <label>Received Date</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input 
                    type="text" 
                    value={formData.date} 
                    onChange={e => setFormData({...formData, date: e.target.value})} 
                    onBlur={handleDateBlur('date')}
                    placeholder="DD-MM-YYYY (e.g. 50226 or 23052026)"
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <div style={{ position: 'absolute', right: '0.5rem', width: '24px', height: '24px', overflow: 'hidden' }}>
                    <span style={{ position: 'absolute', pointerEvents: 'none', fontSize: '1.2rem', top: '-2px', left: 0 }}>📅</span>
                    <input 
                      type="date" 
                      style={{ position: 'absolute', top: 0, left: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer', padding: 0, border: 'none' }}
                      onChange={(e) => {
                        if(e.target.value) {
                          const [y, m, d] = e.target.value.split('-');
                          setFormData(prev => ({...prev, date: `${d}-${m}-${y}`}));
                        }
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Sender Address</label>
            <input 
              type="text" 
              value={formData.receivedFromAddress} 
              onChange={e => setFormData({...formData, receivedFromAddress: e.target.value})} 
              placeholder="Auto Filled or Manual Entry"
            />
          </div>

          <div className="form-group">
            <label>Subject <span className="text-danger">*</span></label>
            <textarea 
              rows="8"
              value={formData.subject} 
              onChange={e => setFormData({...formData, subject: e.target.value})} 
              placeholder="Auto Filled or Manual Entry (Please provide a detailed subject)"
              required 
            />
            <div style={{fontSize: '0.8rem', color: '#64748b', textAlign: 'right', marginTop: '0.25rem'}}>
              Words: {formData.subject.trim() ? formData.subject.trim().split(/\s+/).length : 0}
            </div>
          </div>
          
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
            <div className="form-group">
              <label>Sender Reference No</label>
              <input 
                type="text" 
                value={formData.referenceNo} 
                onChange={e => setFormData({...formData, referenceNo: e.target.value})} 
                placeholder="Auto Filled or Manual Entry"
              />
            </div>
            <div className="form-group">
              <label>Sender Date</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type="text" 
                  value={formData.referenceDate} 
                  onChange={e => setFormData({...formData, referenceDate: e.target.value})} 
                  onBlur={handleDateBlur('referenceDate')}
                  placeholder="DD-MM-YYYY (Auto Filled)"
                  style={{ paddingRight: '2.5rem' }}
                />
                <div style={{ position: 'absolute', right: '0.5rem', width: '24px', height: '24px', overflow: 'hidden' }}>
                  <span style={{ position: 'absolute', pointerEvents: 'none', fontSize: '1.2rem', top: '-2px', left: 0 }}>📅</span>
                  <input 
                    type="date" 
                    style={{ position: 'absolute', top: 0, left: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer', padding: 0, border: 'none' }}
                    onChange={(e) => {
                      if(e.target.value) {
                        const [y, m, d] = e.target.value.split('-');
                        setFormData(prev => ({...prev, referenceDate: `${d}-${m}-${y}`}));
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          </div>



          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
            <div className="form-group">
              <label>Letter Type</label>
              <input 
                type="text" 
                value={formData.letterType} 
                onChange={e => setFormData({...formData, letterType: e.target.value})} 
                placeholder="e.g. Request"
              />
            </div>
            <div className="form-group">
              <label>Priority</label>
              <select value={formData.priority} onChange={e => setFormData({...formData, priority: e.target.value})}>
                <option value="">Select...</option>
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Remarks / Keywords</label>
            <input 
              type="text" 
              value={formData.remarks} 
              onChange={e => setFormData({...formData, remarks: e.target.value})} 
              placeholder="Auto Filled or Manual Entry"
            />
          </div>

          <div style={{display: 'flex', gap: '1rem', marginTop: '2rem'}}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowPreview(true)}>
              👁️ Preview
            </button>
            <button type="submit" className="btn btn-primary" >
              {isSubmitting ? 'Saving...' : '💾 Save Entry'}
            </button>
          </div>
        </form>
      </div>

      {showPreview && (
        <div className="modal-overlay">
          <div className="modal-content" style={{maxWidth: '600px', width: '90%'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
              <h3>Letter Entry Preview</h3>
              <button className="btn-close" onClick={() => setShowPreview(false)}>×</button>
            </div>
            <div style={{background: '#f8fafc', padding: '1rem', borderRadius: '8px', lineHeight: '1.6'}}>
              <p><strong>Sender:</strong> {formData.receivedFromAddress || 'N/A'}</p>
              <p><strong>Ref No:</strong> {formData.referenceNo || 'N/A'} <strong>Date:</strong> {formData.referenceDate || 'N/A'}</p>
              <p><strong>Subject:</strong> {formData.subject}</p>
              <p><strong>Priority:</strong> {formData.priority || 'N/A'}</p>
              <p><strong>Letter Type:</strong> {formData.letterType || 'N/A'}</p>
              <p><strong>Remarks:</strong> {formData.remarks || 'N/A'}</p>
              <p><strong>Uploaded Letter:</strong> {file ? file.name : 'No file'}</p>
              <p><strong>Damage Photo:</strong> {photo ? photo.name : 'No photo'}</p>
            </div>
            <div style={{marginTop: '1rem', textAlign: 'right'}}>
              <button className="btn btn-primary" onClick={() => setShowPreview(false)}>Looks Good</button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Section: Table */}
      <div className="table-wrapper">
        <div className="table-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Clerk Table</h3>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <span style={{ fontWeight: 'bold' }}>Total Count: {pendingLetters.length}</span>
            <button className="btn btn-primary" onClick={handleForwardToOs} >
              Forward to OS ({selectedLetters.length})
            </button>
          </div>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <input 
                  type="checkbox" 
                  checked={selectedLetters.length === pendingLetters.length && pendingLetters.length > 0} 
                  onChange={() => toggleSelectAll(pendingLetters)}
                />
              </th>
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
            </tr>
          </thead>
          <tbody>
            {pendingLetters.map(l => (
              <tr key={l.id}>
                <td>
                  <input 
                    type="checkbox" 
                    checked={selectedLetters.includes(l.id)} 
                    onChange={() => toggleSelect(l.id)}
                  />
                </td>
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
                <td><span className="status-badge" style={{background: '#f1f5f9', color: '#475569'}}>Clerk</span></td>
                <td><span className="status-badge status-pending">Pending</span></td>
              </tr>
            ))}
            {pendingLetters.length === 0 && (
              <tr><td colSpan="8" className="text-center">No pending letters in your queue.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ClerkWorkspace;
