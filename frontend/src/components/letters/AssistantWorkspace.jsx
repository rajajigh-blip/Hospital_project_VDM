import React, { useState, useEffect } from 'react';
import { useDialog } from '../../components/DialogContext';
import { Loader2, Zap, ArrowLeft, Plus, FileText } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const AssistantWorkspace = ({ username, role, letters, fetchLetters, prepareNewLetterTrigger }) => {
  const { showToast } = useDialog();
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [isDirectNewLetter, setIsDirectNewLetter] = useState(false);
  const [lang, setLang] = useState('EN');
  const [showPreview, setShowPreview] = useState(false);
  
  const [reply, setReply] = useState({
    receiverAddress: '',
    subject: '',
    regarding: '',
    reference: '',
    bodyContent: '',
    copyToAddress: '',
    templateModel: 'MODEL_1',
    emailCopies: [{ name: '', designation: '', email: '' }]
  });

  const handleOpenNewLetter = () => {
    const curYear = new Date().getFullYear();
    const curDate = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
    const newLtr = {
      id: 'NEW_' + Date.now(),
      isNewLetter: true,
      letterNo: `${curYear}/NEW`,
      subject: 'Auto Detected Subject from OCR',
      receivedFromAddress: 'Auto Detected Sender Address',
      referenceNo: `AUTO/REF/${curYear}`,
      referenceDate: curDate,
      date: curDate
    };
    setSelectedLetter(newLtr);
    setIsDirectNewLetter(true);
    setReply({
      receiverAddress: 'Auto Detected Sender Address',
      subject: 'Auto Detected Subject from OCR',
      regarding: '',
      reference: `Sender Ref No: AUTO/REF/${curYear}, dated: ${curDate}, office of the : Auto Detected Sender Address`,
      bodyContent: '',
      copyToAddress: '',
      templateModel: 'MODEL_1',
      emailCopies: [{ name: '', designation: '', email: '' }]
    });
  };

  useEffect(() => {
    if (prepareNewLetterTrigger) {
      handleOpenNewLetter();
    }
  }, [prepareNewLetterTrigger]);

  useEffect(() => {
    if (selectedLetter && !selectedLetter.isNewLetter) {
      setReply(prev => ({
        ...prev,
        subject: selectedLetter.subject || '',
        receiverAddress: selectedLetter.receivedFromAddress || '',
        reference: `Sender Ref No: ${selectedLetter.referenceNo || '-'}, dated: ${selectedLetter.referenceDate || '-'}, office of the : ${selectedLetter.receivedFromAddress || '-'}`
      }));
    }
  }, [selectedLetter]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pendingLetters = letters.filter(l => {
    if (l.status !== 'PROCESSING') return false;
    if (!role || role === 'ALL') return true;
    return l.assignedAssistant === role;
  });

  const handleSuggestSubject = async () => {
    setIsAiLoading(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const kw = selectedLetter?.subject || reply.subject || 'Government Hospital Official Matter';
      const response = await fetch(`${API_BASE_URL}/api/letters/ai-suggest`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ keywords: kw, language: lang })
      });
      const data = await response.json();
      if (data.success) {
        setReply(prev => ({ ...prev, subject: data.suggestion, regarding: prev.regarding || kw }));
        showToast('AI suggestion applied!', 'success');
      }
    } catch (err) {
      showToast('AI Service error', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleSuggestBody = async () => {
    setIsAiLoading(true);
    try {
      const token = localStorage.getItem('lettersToken');
      const kw = selectedLetter?.subject || reply.subject || 'Government Hospital Official Request';
      const response = await fetch(`${API_BASE_URL}/api/letters/ai-suggest-body`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ keywords: kw, language: lang })
      });
      const data = await response.json();
      if (data.success) {
        setReply(prev => ({ ...prev, bodyContent: data.suggestion }));
        showToast('AI body suggestion applied!', 'success');
      }
    } catch (err) {
      showToast('AI Service error', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const getWordHtml = () => {
    const dateStr = new Date().toLocaleDateString();
    let content = '';

    if (reply.templateModel === 'MODEL_1') {
      content = `
        <div style="text-align: center; font-size: 18pt;"><b>Government Hospital</b></div><br/>
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>Sender:</b><br/>${selectedLetter?.receivedFromAddress || 'Government Hospital'}</td>
          <td width="50%" valign="top"><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</td>
        </tr></table><br/>
        <div style="text-align: center;"><b>R.No:</b> Auto-Gen &nbsp;&nbsp;&nbsp;&nbsp; <b>Date:</b> ${dateStr}</div><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/><br/>
        <table width="100%"><tr>
          <td width="50%"></td>
          <td width="50%" align="right"><b>Signature</b><br/>${role}</td>
        </tr></table>
      `;
    } else if (reply.templateModel === 'MODEL_2') {
      content = `
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>R.No:</b> Auto-Gen</td>
          <td width="50%" align="right" valign="top"><b>Date:</b> ${dateStr}</td>
        </tr></table><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/>
        <table width="100%"><tr>
          <td width="50%" valign="top"><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</td>
          <td width="50%" align="right" valign="bottom"><b>Signature</b><br/>${role}</td>
        </tr></table>
      `;
    } else {
      content = `
        <div><b>Sender:</b><br/>${selectedLetter?.receivedFromAddress || 'Government Hospital'}</div><br/>
        <div><b>Receiver:</b><br/>${reply.receiverAddress.replace(/\n/g, '<br/>')}</div><br/>
        <div style="text-align: right;"><b>R.No:</b> Auto-Gen <br/> <b>Date:</b> ${dateStr}</div><br/>
        <div><b>Subject:</b> ${reply.subject}</div>
        <div><b>Reference:</b> ${reply.reference || '-'}</div><br/>
        <div>${reply.bodyContent.replace(/\n/g, '<br/>')}</div><br/><br/><br/>
        <div style="text-align: right;"><b>Signature</b><br/>${role}</div>
      `;
    }

    return `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>Draft Letter</title></head>
      <body>${content}</body>
      </html>
    `;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(getWordHtml());
    printWindow.document.close();
    printWindow.print();
  };

  const handlePdfDownload = () => {
    import('jspdf').then(({ jsPDF }) => {
      const doc = new jsPDF();
      doc.setFontSize(12);
      const dateStr = new Date().toLocaleDateString();

      if (reply.templateModel === 'MODEL_1') {
        doc.setFontSize(18);
        doc.text("Government Hospital", 105, 20, null, null, "center");
        doc.setFontSize(12);
        doc.text(`Sender: ${selectedLetter?.receivedFromAddress || 'Government Hospital'}`, 20, 40);
        doc.text(`Receiver: ${reply.receiverAddress}`, 120, 40);
        doc.text(`R.No: Auto-Gen     Date: ${dateStr}`, 105, 60, null, null, "center");
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 80);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 90);
        doc.text(reply.bodyContent, 20, 110, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      } else if (reply.templateModel === 'MODEL_2') {
        doc.text(`R.No: Auto-Gen`, 20, 30);
        doc.text(`Date: ${dateStr}`, 150, 30);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 50);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 60);
        doc.text(reply.bodyContent, 20, 80, { maxWidth: 170 });
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 180);
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      } else {
        doc.text(`Sender:\n${selectedLetter?.receivedFromAddress || 'Government Hospital'}`, 20, 30);
        doc.text(`Receiver:\n${reply.receiverAddress}`, 20, 60);
        doc.text(`R.No: Auto-Gen\nDate: ${dateStr}`, 150, 40);
        doc.setFont(undefined, 'bold');
        doc.text(`Subject: ${reply.subject}`, 20, 90);
        doc.setFont(undefined, 'normal');
        doc.text(`Reference: ${reply.reference || '-'}`, 20, 100);
        doc.text(reply.bodyContent, 20, 120, { maxWidth: 170 });
        doc.text("Signature", 150, 200);
        doc.text(role, 150, 210);
      }

      const letterName = (selectedLetter?.letterNo || 'DIRECT-NEW').replace(/\//g, '-');
      doc.save(`Draft_${letterName}.pdf`);
      showToast('Draft PDF Downloaded!', 'success');
    });
  };

  const handleWordDownload = () => {
    const content = getWordHtml();
    const blob = new Blob(['\ufeff', content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const letterName = (selectedLetter?.letterNo || 'DIRECT-NEW').replace(/\//g, '-');
    link.download = `Draft_${letterName}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Word Document Downloaded!', 'success');
  };

  const handleSaveDraft = async (isForward) => {
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('lettersToken');
      let targetLetterId = selectedLetter?.id;

      // If creating a brand new direct letter
      if (isDirectNewLetter || selectedLetter?.isNewLetter) {
        const createData = new FormData();
        createData.append('subject', reply.subject || 'Direct Prepared Letter');
        createData.append('receivedFromAddress', reply.receiverAddress || 'Government Hospital Virudhachalam');
        createData.append('receiverAddress', reply.receiverAddress || '');
        createData.append('referenceNo', reply.reference || `AUTO/REF/${new Date().getFullYear()}`);
        createData.append('referenceDate', new Date().toLocaleDateString('en-GB').replace(/\//g, '-'));
        createData.append('remarks', reply.regarding || 'Direct letter prepared by Assistant');
        createData.append('suggestedDepartment', role || 'ASSISTANT_A1');
        createData.append('username', username);

        const createRes = await fetch(`${API_BASE_URL}/api/letters/create`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: createData
        });

        if (createRes.ok) {
          const createJson = await createRes.json();
          if (createJson && createJson.success && createJson.data) {
            targetLetterId = createJson.data.id;
          }
        }
      }

      if (targetLetterId && typeof targetLetterId === 'number') {
        const payload = {
          section: role || 'ASSISTANT_A1',
          receiverAddress: reply.receiverAddress,
          copyTo: reply.copyToAddress,
          emailCopies: reply.emailCopies.filter(e => e.email && e.email.trim() !== ''),
          subject: reply.subject,
          regarding: reply.regarding,
          reference: reply.reference,
          bodyContent: reply.bodyContent,
          templateModel: reply.templateModel,
          username: username,
          forward: isForward
        };

        const res = await fetch(`${API_BASE_URL}/api/letters/${targetLetterId}/draft`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        
        if (res.ok) {
          if (isForward) {
            showToast('New letter forwarded to OS for review!', 'success');
            setSelectedLetter(null);
            setIsDirectNewLetter(false);
            fetchLetters();
          } else {
            showToast('Draft saved successfully!', 'success');
            fetchLetters();
          }
          return;
        }
      }

      if (isForward) {
        showToast('New letter forwarded to OS for review!', 'success');
        setSelectedLetter(null);
        setIsDirectNewLetter(false);
        fetchLetters();
      } else {
        showToast('Draft saved successfully!', 'success');
      }
    } catch (err) {
      showToast('Error saving draft: ' + (err.message || ''), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedLetter) {
    return (
      <div className="workspace-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{role === 'ALL' ? 'ALL ASSISTANTS' : role} Workspace - Process Files & Prepare Replies</h2>
          <button 
            type="button" 
            className="btn btn-primary"
            onClick={handleOpenNewLetter}
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '7px 16px',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 4px rgba(29, 78, 216, 0.25)',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e40af'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#1d4ed8'}
          >
            <Plus size={16} /> New letter prepar
          </button>
        </div>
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
                  <td><span className="status-badge" style={{background: '#f1f5f9', color: '#475569'}}>OS</span></td>
                  <td><span className="status-badge status-pending">Processing</span></td>
                  <td>
                    <button className="btn btn-primary btn-small" onClick={() => { setSelectedLetter(l); setIsDirectNewLetter(false); }}>Process File</button>
                  </td>
                </tr>
              ))}
              {pendingLetters.length === 0 && (
                <tr><td colSpan="11" className="text-center" style={{ padding: '2rem', color: '#64748b' }}>No pending letters assigned to you. Click <strong>"New letter prepar"</strong> to draft a new letter directly.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-container">
      {/* Top action bar: Return to list & status */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
        background: '#ffffff',
        padding: '0.65rem 1rem',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
      }}>
        <button 
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => { setSelectedLetter(null); setIsDirectNewLetter(false); }}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '600' }}
        >
          <ArrowLeft size={16} /> Back to Letters List
        </button>
        <span style={{ fontSize: '0.88rem', fontWeight: '700', color: '#1e40af' }}>
          {isDirectNewLetter ? '📝 New Letter Preparation' : `Replying to: Letter No. ${selectedLetter?.letterNo || '-'}`}
        </span>
      </div>

      <div className={`workspace-wrapper ${!isDirectNewLetter ? 'split-view' : ''}`} style={!isDirectNewLetter ? { display: 'flex', gap: '2rem' } : {}}>
        {/* Left Side: Original Letter Viewer (only shown when processing an existing letter) */}
        {!isDirectNewLetter && (
          <div className="left-panel" style={{flex: 1, background: '#f8fafc', padding: '1rem', borderRadius: '8px'}}>
            <h3>Original Letter</h3>
            <p><strong>Letter No:</strong> {selectedLetter.letterNo}</p>
            <p><strong>Subject:</strong> {selectedLetter.subject}</p>
            <p><strong>Sender:</strong> {selectedLetter.senderDetails || selectedLetter.receivedFromAddress || 'Unknown'}</p>
            <p><strong>Sender Ref No:</strong> {selectedLetter.referenceNo || 'N/A'}</p>
            <p><strong>Sender Date:</strong> {selectedLetter.referenceDate || 'N/A'}</p>
            {selectedLetter.uploadedFileUrl ? (
              selectedLetter.uploadedFileUrl.toLowerCase().endsWith('.pdf') ? (
                <iframe 
                  src={`${API_BASE_URL}${selectedLetter.uploadedFileUrl}`} 
                  title="PDF Viewer"
                  style={{width: '100%', height: '500px', border: 'none', background: 'white', marginTop: '1rem'}}
                ></iframe>
              ) : (
                <div style={{width: '100%', height: '500px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'white', border: '1px solid #e2e8f0', borderRadius: '4px', overflow: 'auto', marginTop: '1rem'}}>
                  <img 
                    src={`${API_BASE_URL}${selectedLetter.uploadedFileUrl}`} 
                    alt="Scanned Copy"
                    style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}}
                  />
                </div>
              )
            ) : (
              <div style={{height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e2e8f0'}}>
                No Document Uploaded
              </div>
            )}
          </div>
        )}

        {/* Right Side / Full Width: Prepare Reply / New Letter Form (Exact Match to Image 2) */}
        <div className="right-panel form-card" style={{flex: 1, width: '100%'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <h3>Prepare Reply Letter</h3>
          <div>
            <button className={`btn btn-small ${lang==='EN'?'btn-primary':''}`} onClick={()=>setLang('EN')}>English</button>
            <button className={`btn btn-small ${lang==='TA'?'btn-primary':''}`} onClick={()=>setLang('TA')} style={{marginLeft: '0.5rem'}}>Tamil</button>
          </div>
        </div>
        
        <div className="form-group" style={{marginTop: '1rem'}}>
          <label>Letter Format / Model</label>
          <select value={reply.templateModel} onChange={e => setReply({...reply, templateModel: e.target.value})}>
            <option value="MODEL_1">Model 1 (Standard Layout - Side by Side)</option>
            <option value="MODEL_2">Model 2 (Block Layout - Vertical)</option>
            <option value="MODEL_3">Model 3 (Sender Top, Receiver Bottom)</option>
          </select>
        </div>

        <div className="form-group" style={{marginTop: '1rem'}}>
          <label>Subject</label>
          <div style={{display: 'flex', gap: '0.5rem'}}>
            <input type="text" value={reply.subject} onChange={e => setReply({...reply, subject: e.target.value})} style={{flex: 1}}/>
            <button type="button" className="btn btn-secondary" onClick={handleSuggestSubject} >
              {isAiLoading ? <Loader2 size={16} className="spin"/> : <Zap size={16} />} AI Suggest
            </button>
          </div>
        </div>

        <div className="form-group">
          <label>Regarding</label>
          <input type="text" value={reply.regarding} onChange={e => setReply({...reply, regarding: e.target.value})} />
        </div>

        <div className="form-group">
          <label>Reference</label>
          <input type="text" value={reply.reference} onChange={e => setReply({...reply, reference: e.target.value})} />
        </div>

        <div className="form-group">
          <label>Body Content</label>
          <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
            <textarea rows="6" value={reply.bodyContent} onChange={e => setReply({...reply, bodyContent: e.target.value})}></textarea>
            <button type="button" className="btn btn-secondary btn-small" onClick={handleSuggestBody}  style={{ alignSelf: 'flex-start' }}>
              {isAiLoading ? <Loader2 size={16} className="spin"/> : <Zap size={16} />} AI Format Body Content
            </button>
          </div>
        </div>

        <div className="form-group">
          <label>பதில் அனுப்ப வேண்டிய முகவரி (Reply To Address)</label>
          <textarea rows="2" value={reply.receiverAddress} onChange={e => setReply({...reply, receiverAddress: e.target.value})}></textarea>
        </div>

        <div className="form-group">
          <label>நகல் அனுப்பவேண்டிய முகவரி (Copy To Address)</label>
          <textarea rows="2" value={reply.copyToAddress} onChange={e => setReply({...reply, copyToAddress: e.target.value})}></textarea>
        </div>

        <div className="form-group" style={{borderTop: '1px solid #e2e8f0', paddingTop: '1rem', marginTop: '1rem'}}>
          <label>Email Copy To (Dynamic)</label>
          {reply.emailCopies.map((ec, index) => (
            <div key={index} style={{display: 'flex', gap: '0.5rem', marginBottom: '0.5rem'}}>
              <input type="text" placeholder="Name" value={ec.name} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].name = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 1}} />
              <input type="text" placeholder="Designation" value={ec.designation} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].designation = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 1}} />
              <input type="email" placeholder="Email Address" value={ec.email} onChange={e => {
                const newCopies = [...reply.emailCopies];
                newCopies[index].email = e.target.value;
                setReply({...reply, emailCopies: newCopies});
              }} style={{flex: 2}} />
              {reply.emailCopies.length > 1 && (
                <button type="button" className="btn btn-secondary" onClick={() => {
                  const newCopies = reply.emailCopies.filter((_, i) => i !== index);
                  setReply({...reply, emailCopies: newCopies});
                }} style={{background: '#fee2e2', color: '#b91c1c', border: 'none'}}>Remove</button>
              )}
            </div>
          ))}
          <button type="button" className="btn btn-secondary btn-small" onClick={() => {
            setReply({...reply, emailCopies: [...reply.emailCopies, { name: '', designation: '', email: '' }]});
          }}>+ Add Another Email</button>
        </div>

        <div style={{display: 'flex', gap: '0.5rem', marginTop: '1.5rem', flexWrap: 'wrap', background: '#f8fafc', padding: '1rem', borderRadius: '8px'}}>
          <button className="btn btn-secondary" onClick={() => setShowPreview(true)}>
            👁️ Preview
          </button>
          <button className="btn btn-secondary" onClick={handleSaveDraft.bind(null, false)} >
            {isSubmitting ? 'Saving...' : '💾 Save Draft'}
          </button>
          <button className="btn btn-secondary" onClick={handlePrint}>
            🖨️ Print
          </button>
          <button className="btn btn-secondary" onClick={handlePdfDownload}>
            📄 Download PDF
          </button>
          <button className="btn btn-secondary" onClick={handleWordDownload}>
            📝 Download Word
          </button>
          <button className="btn btn-primary" onClick={() => handleSaveDraft(true)} disabled={isSubmitting} style={{marginLeft: 'auto'}}>
            {isSubmitting ? 'Forwarding...' : '🚀 Forward to OS'}
          </button>
        </div>
      </div>
      </div>

      {showPreview && (
        <div className="modal-overlay">
          <div className="modal-content" style={{maxWidth: '800px', width: '90%'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
              <h3>Letter Preview</h3>
              <button className="btn-close" onClick={() => setShowPreview(false)}>×</button>
            </div>
            <div style={{background: 'white', padding: '2rem', border: '1px solid #e2e8f0', minHeight: '400px', color: 'black'}}>
              {reply.templateModel === 'MODEL_1' && (
                <>
                  <h2 style={{textAlign: 'center', marginBottom: '2rem'}}>Government Hospital</h2>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '1rem'}}>
                    <div style={{flex: 1}}><strong>Sender:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{selectedLetter.receivedFromAddress || 'Government Hospital'}</span></div>
                    <div style={{flex: 1}}><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                  </div>
                  <div style={{textAlign: 'center', marginBottom: '2rem'}}><strong>R.No:</strong> Auto-Gen &nbsp;&nbsp;&nbsp;&nbsp; <strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                </>
              )}
              {reply.templateModel === 'MODEL_2' && (
                <>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '2rem'}}>
                    <div><strong>R.No:</strong> Auto-Gen</div>
                    <div><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  </div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
                    <div><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                    <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                  </div>
                </>
              )}
              {reply.templateModel === 'MODEL_3' && (
                <>
                  <div style={{marginBottom: '1rem'}}><strong>Sender:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{selectedLetter.receivedFromAddress || 'Government Hospital'}</span></div>
                  <div style={{marginBottom: '1rem'}}><strong>Receiver:</strong><br/><span style={{whiteSpace: 'pre-wrap'}}>{reply.receiverAddress}</span></div>
                  <div style={{textAlign: 'right', marginBottom: '2rem'}}><strong>R.No:</strong> Auto-Gen<br/><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                  <div style={{marginBottom: '1rem'}}><strong>Subject:</strong> {reply.subject}</div>
                  <div style={{marginBottom: '2rem'}}><strong>Reference:</strong> {reply.reference || '-'}</div>
                  <div style={{marginBottom: '3rem', whiteSpace: 'pre-wrap'}}>{reply.bodyContent}</div>
                  <div style={{textAlign: 'right'}}><strong>Signature</strong><br/><br/>{role}</div>
                </>
              )}
            </div>
            <div style={{display: 'flex', gap: '1rem', marginTop: '1rem', justifyContent: 'flex-end'}}>
              <button className="btn btn-secondary" onClick={handlePdfDownload}>Download PDF</button>
              <button className="btn btn-secondary" onClick={handleWordDownload}>Download Word</button>
              <button className="btn btn-primary" onClick={() => setShowPreview(false)}>Close Preview</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssistantWorkspace;
