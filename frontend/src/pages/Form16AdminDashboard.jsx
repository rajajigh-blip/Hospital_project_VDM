import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, Upload, Search, Edit, Trash2, LogOut, Loader2, Plus, 
  CheckCircle, AlertTriangle, RefreshCw, X, FileUp, Database, User, Calendar, Info
} from 'lucide-react';
import './AdminDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const Form16AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('manage'); // 'manage' or 'bulk'
  const [token, setToken] = useState('');
  const [adminName, setAdminName] = useState('');
  
  // Tab 1: Manage State
  const [records, setRecords] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState('');
  
  // Edit Modal State
  const [editingRecord, setEditingRecord] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPan, setEditPan] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editFy, setEditFy] = useState('');
  const [editFile, setEditFile] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  
  // Tab 2: Bulk Upload Queue State
  const [uploadQueue, setUploadQueue] = useState([]);
  const [uploadingAll, setUploadingAll] = useState(false);
  const [uploadSummary, setUploadSummary] = useState(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  // Authentication Check
  useEffect(() => {
    const savedToken = localStorage.getItem('form16Token');
    const savedName = localStorage.getItem('form16Name') || 'Administrator';
    
    if (!savedToken) {
      navigate('/form16/login');
      return;
    }
    
    setToken(savedToken);
    setAdminName(savedName);
    fetchRecords(savedToken, searchQuery);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('form16Token');
    localStorage.removeItem('form16Username');
    localStorage.removeItem('form16Role');
    localStorage.removeItem('form16Name');
    navigate('/form16');
  };

  // Fetch Form-16 entries
  const fetchRecords = async (authToken, query = '') => {
    setLoadingRecords(true);
    setRecordsError('');
    try {
      const url = query 
        ? `${API_BASE_URL}/api/form16/admin/list?query=${encodeURIComponent(query)}` 
        : `${API_BASE_URL}/api/form16/admin/list`;
        
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      
      if (res.ok) {
        const data = await res.json();
        setRecords(data);
      } else if (res.status === 403 || res.status === 401) {
        handleLogout();
      } else {
        setRecordsError('Failed to fetch Form-16 records.');
      }
    } catch (err) {
      setRecordsError('Could not connect to the server.');
    } finally {
      setLoadingRecords(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRecords(token, searchQuery);
  };

  const handleRefresh = () => {
    fetchRecords(token, searchQuery);
  };

  // Delete Record
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete the Form-16 record for ${name}?`)) {
      return;
    }
    
    try {
      const res = await fetch(`${API_BASE_URL}/api/form16/admin/delete/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (res.ok) {
        alert('Record deleted successfully.');
        fetchRecords(token, searchQuery);
      } else {
        alert('Failed to delete record.');
      }
    } catch (err) {
      alert('Error connecting to the server.');
    }
  };

  // Open Edit Modal
  const openEditModal = (rec) => {
    setEditingRecord(rec);
    setEditName(rec.employeeName);
    setEditPan(rec.panNumber);
    setEditCode(rec.employeeCode);
    setEditFy(rec.financialYear);
    setEditFile(null);
    setUpdateError('');
    setUpdateSuccess('');
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setUpdateError('');
    setUpdateSuccess('');
    
    if (!editName || !editPan || !editCode || !editFy) {
      setUpdateError('All metadata fields are required.');
      return;
    }
    if (editPan.length !== 10) {
      setUpdateError('PAN must be 10 characters.');
      return;
    }
    
    setUpdating(true);
    
    try {
      const formData = new FormData();
      formData.append('panNumber', editPan.toUpperCase());
      formData.append('employeeName', editName);
      formData.append('employeeCode', editCode);
      formData.append('financialYear', editFy);
      if (editFile) {
        formData.append('file', editFile);
      }
      
      const res = await fetch(`${API_BASE_URL}/api/form16/admin/update/${editingRecord.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (res.ok) {
        setUpdateSuccess('Record updated successfully.');
        setTimeout(() => {
          setEditingRecord(null);
          fetchRecords(token, searchQuery);
        }, 1200);
      } else {
        const errorText = await res.text();
        setUpdateError(errorText || 'Failed to update record.');
      }
    } catch (err) {
      setUpdateError('Could not connect to the server.');
    } finally {
      setUpdating(false);
    }
  };

  // SMART FILENAME PARSING
  // Extracts PAN, Code, FY, Name from filenames.
  // Filename Examples:
  // - ABCDE1234F_10023_RajeshKumar_FY2024-25.pdf
  // - John_Doe_EMP102_ABCDE1234F_2025-26.pdf
  const parseFilename = (filename) => {
    const nameWithoutExt = filename.replace(/\.pdf$/i, '');
    
    // 1. PAN Pattern: 5 letters, 4 digits, 1 letter
    const panRegex = /[A-Z]{5}[0-9]{4}[A-Z]/i;
    const panMatch = nameWithoutExt.match(panRegex);
    const panNumber = panMatch ? panMatch[0].toUpperCase() : '';
    
    // 2. Financial Year Pattern: e.g. 2024-25, 2024-2025, FY24-25, FY2024-25
    const fyRegex = /(?:FY)?[0-9]{4}-[0-9]{2,4}/i;
    const fyMatch = nameWithoutExt.match(fyRegex);
    let financialYear = fyMatch ? fyMatch[0] : '';
    // Normalize FY format (e.g. remove "FY" prefix)
    financialYear = financialYear.replace(/FY/i, '');
    
    // 3. Employee Code Pattern: matches EMP123, or simple numeric string of 4-6 digits that isn't part of PAN or FY
    const empCodeRegex = /(?:EMP[0-9]+|\b[0-9]{4,6}\b)/i;
    let employeeCode = '';
    // Search for code matches
    const codeMatches = nameWithoutExt.match(new RegExp(empCodeRegex, 'gi'));
    if (codeMatches) {
      // Find the first match that isn't part of the PAN digits or FY digits
      for (const match of codeMatches) {
        const cleanMatch = match.trim();
        // Skip if this is part of the PAN
        if (panNumber && panNumber.includes(cleanMatch)) continue;
        // Skip if this is part of the FY
        if (financialYear && financialYear.includes(cleanMatch)) continue;
        employeeCode = cleanMatch;
        break;
      }
    }
    
    // 4. Extract Name: Remove PAN, FY, Code, and delimiters (underscores/hyphens), then clean up
    let cleanName = nameWithoutExt;
    if (panMatch) cleanName = cleanName.replace(panMatch[0], '');
    if (fyMatch) cleanName = cleanName.replace(fyMatch[0], '');
    if (employeeCode) cleanName = cleanName.replace(new RegExp(employeeCode, 'i'), '');
    
    // Replace underscores, hyphens, and multiple spaces with a single space
    cleanName = cleanName
      .replace(/[_+\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
      
    // Capitalize words
    const employeeName = cleanName
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'Unknown Staff';
      
    return {
      panNumber,
      employeeName,
      employeeCode: employeeCode || 'EMP000',
      financialYear: financialYear || '2024-25'
    };
  };

  // Handle Drag & Drop / Select Files
  const handleFileSelection = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;
    
    const newQueueItems = selectedFiles.map((file, index) => {
      const parsed = parseFilename(file.name);
      return {
        id: `local_${Date.now()}_${index}`,
        file,
        fileName: file.name,
        panNumber: parsed.panNumber,
        employeeName: parsed.employeeName,
        employeeCode: parsed.employeeCode,
        financialYear: parsed.financialYear,
        status: 'pending', // 'pending', 'uploading', 'success', 'error'
        progress: 0,
        errorMessage: ''
      };
    });
    
    setUploadQueue(prev => [...prev, ...newQueueItems]);
    // Clear input value so same files can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveQueueItem = (id) => {
    setUploadQueue(prev => prev.filter(item => item.id !== id));
  };

  const handleUpdateQueueItemField = (id, field, value) => {
    setUploadQueue(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  const handleClearQueue = () => {
    if (window.confirm('Clear all files from the upload queue?')) {
      setUploadQueue([]);
      setUploadSummary(null);
    }
  };

  // Execute Bulk Upload Sequentially
  const handleBulkUploadSubmit = async () => {
    if (uploadQueue.length === 0) return;
    
    // Validate queue items
    const invalidItems = uploadQueue.filter(item => 
      !item.employeeName.trim() || 
      !item.panNumber.trim() || 
      item.panNumber.trim().length !== 10 ||
      !item.employeeCode.trim() ||
      !item.financialYear.trim()
    );
    
    if (invalidItems.length > 0) {
      alert('Please fill out all metadata columns properly (PAN must be 10 characters) before uploading.');
      return;
    }
    
    setUploadingAll(true);
    setUploadSummary(null);
    
    let successCount = 0;
    let failureCount = 0;
    
    // Loop through queue items sequentially to prevent server overload
    for (let i = 0; i < uploadQueue.length; i++) {
      const item = uploadQueue[i];
      if (item.status === 'success') {
        successCount++;
        continue;
      }
      
      // Update item status to 'uploading'
      setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'uploading', progress: 10 } : q));
      
      try {
        const formData = new FormData();
        formData.append('file', item.file);
        formData.append('panNumber', item.panNumber.toUpperCase().trim());
        formData.append('employeeName', item.employeeName.trim());
        formData.append('employeeCode', item.employeeCode.trim());
        formData.append('financialYear', item.financialYear.trim());
        
        // Use XMLHttpRequest to track progress
        const response = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${API_BASE_URL}/api/form16/admin/upload`);
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
          
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
              const pct = Math.round((e.loaded / e.total) * 90); // Scale up to 90%
              setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, progress: pct } : q));
            }
          };
          
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(JSON.parse(xhr.responseText));
            } else {
              reject(new Error(xhr.responseText || 'Upload failed.'));
            }
          };
          
          xhr.onerror = () => reject(new Error('Network error.'));
          xhr.send(formData);
        });
        
        // Success
        successCount++;
        setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'success', progress: 100 } : q));
      } catch (err) {
        // Failure
        failureCount++;
        setUploadQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'error', progress: 0, errorMessage: err.message || 'Error uploading' } : q));
      }
    }
    
    setUploadingAll(false);
    setUploadSummary({
      total: uploadQueue.length,
      success: successCount,
      failed: failureCount
    });
    
    // Refresh records list
    fetchRecords(token, searchQuery);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#0f172a', color: '#f8fafc', fontFamily: 'Outfit, sans-serif' }}>
      
      {/* Dashboard Top Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 2rem', background: '#1e293b', borderBottom: '1px solid #334155' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', width: '38px', height: '38px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '10px', alignItems: 'center', justifyContents: 'center', padding: '8px' }}>
            <Database size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: '800', margin: '0' }}>Form-16 Admin</h2>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Connected as <strong>{adminName}</strong></span>
          </div>
        </div>
        
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            onClick={() => setActiveTab('manage')}
            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: 'none', background: activeTab === 'manage' ? '#3b82f6' : 'transparent', color: activeTab === 'manage' ? '#fff' : '#94a3b8', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', transition: 'all 0.2s' }}
          >
            <FileText size={16} /> Manage Documents
          </button>
          <button 
            onClick={() => setActiveTab('bulk')}
            style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: 'none', background: activeTab === 'bulk' ? '#3b82f6' : 'transparent', color: activeTab === 'bulk' ? '#fff' : '#94a3b8', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', transition: 'all 0.2s' }}
          >
            <Upload size={16} /> Bulk Upload
          </button>
        </div>

        <button 
          onClick={handleLogout}
          style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem', fontWeight: '600' }}
        >
          <LogOut size={16} /> Sign Out
        </button>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '2rem' }}>
        
        {/* TAB 1: MANAGE AND SEARCH RECORDS */}
        {activeTab === 'manage' && (
          <div style={{ background: 'rgba(30, 41, 59, 0.4)', padding: '2rem', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', marginBottom: '2rem' }}>
              <div>
                <h3 style={{ fontSize: '1.4rem', fontWeight: '800', margin: '0' }}>Form-16 Files Catalog</h3>
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>Search, replace, or delete employee tax statements</p>
              </div>
              
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
                  <div style={{ position: 'relative', width: '280px' }}>
                    <input 
                      type="text" 
                      placeholder="Search Name, PAN, Code, or FY..." 
                      value={searchQuery}
                      onChange={handleSearchChange}
                      style={{ width: '100%', padding: '0.6rem 0.6rem 0.6rem 2.2rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', outline: 'none', fontSize: '0.9rem' }}
                    />
                    <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  </div>
                  <button type="submit" style={{ padding: '0 1rem', background: '#3b82f6', border: 'none', color: '#fff', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>
                    Search
                  </button>
                </form>
                <button 
                  onClick={handleRefresh}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '38px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#94a3b8', cursor: 'pointer' }}
                  title="Refresh List"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            {recordsError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '12px', color: '#fca5a5', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
                <AlertTriangle size={18} />
                <span>{recordsError}</span>
              </div>
            )}

            {/* Grid Table of Records */}
            {loadingRecords ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', padding: '5rem 0' }}>
                <Loader2 className="animate-spin" size={32} style={{ color: '#3b82f6' }} />
                <span style={{ color: '#64748b' }}>Loading records...</span>
              </div>
            ) : records.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '5rem 0', color: '#64748b' }}>
                <FileText size={48} style={{ margin: '0 auto 1rem', color: '#334155' }} />
                <h3>No records found.</h3>
                <p style={{ fontSize: '0.85rem' }}>Try modifying your search or upload files in the "Bulk Upload" tab.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #334155', color: '#94a3b8', fontWeight: '600' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Employee Name</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Employee Code</th>
                      <th style={{ padding: '0.75rem 1rem' }}>PAN Number</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Financial Year</th>
                      <th style={{ padding: '0.75rem 1rem' }}>File Name</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Upload Date</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((rec) => (
                      <tr key={rec.id} style={{ borderBottom: '1px solid #1e293b', background: 'transparent', transition: 'background 0.2s' }} className="table-row-hover">
                        <td style={{ padding: '1rem', fontWeight: '700', color: '#f8fafc' }}>{rec.employeeName}</td>
                        <td style={{ padding: '1rem', color: '#94a3b8' }}>{rec.employeeCode}</td>
                        <td style={{ padding: '1rem', color: '#94a3b8', fontFamily: 'monospace', fontWeight: '600', letterSpacing: '1px' }}>{rec.panNumber}</td>
                        <td style={{ padding: '1rem', color: '#60a5fa', fontWeight: '600' }}>{rec.financialYear}</td>
                        <td style={{ padding: '1rem', color: '#64748b', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rec.fileName}>{rec.fileName}</td>
                        <td style={{ padding: '1rem', color: '#64748b' }}>{new Date(rec.uploadDate).toLocaleDateString()}</td>
                        <td style={{ padding: '1rem', display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                          <button 
                            onClick={() => openEditModal(rec)}
                            style={{ padding: '0.4rem', background: 'rgba(59, 130, 246, 0.1)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '6px', cursor: 'pointer', transition: 'all 0.2s' }}
                            title="Edit / Replace File"
                          >
                            <Edit size={14} />
                          </button>
                          <button 
                            onClick={() => handleDelete(rec.id, rec.employeeName)}
                            style={{ padding: '0.4rem', background: 'rgba(239, 68, 68, 0.1)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '6px', cursor: 'pointer', transition: 'all 0.2s' }}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BULK UPLOAD PORTAL */}
        {activeTab === 'bulk' && (
          <div style={{ background: 'rgba(30, 41, 59, 0.4)', padding: '2rem', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.05)' }}>
            
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.4rem', fontWeight: '800', margin: '0' }}>Bulk Upload Portal</h3>
              <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>Select multiple employee Form-16 PDFs (e.g. 100+ files). The system will auto-parse metadata from filenames.</p>
            </div>

            {/* Drag and Drop Zone */}
            <div 
              onClick={() => fileInputRef.current.click()}
              style={{ padding: '3rem 2rem', background: 'rgba(15, 23, 42, 0.3)', border: '2px dashed #334155', borderRadius: '16px', textAlign: 'center', cursor: 'pointer', transition: 'all 0.2s', marginBottom: '2rem' }}
              onMouseOver={(e) => e.currentTarget.style.borderColor = '#3b82f6'}
              onMouseOut={(e) => e.currentTarget.style.borderColor = '#334155'}
            >
              <input 
                type="file" 
                ref={fileInputRef}
                multiple 
                accept=".pdf" 
                onChange={handleFileSelection}
                style={{ display: 'none' }}
              />
              <FileUp size={48} style={{ color: '#3b82f6', margin: '0 auto 1rem' }} />
              <h4 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>Drag &amp; Drop Form-16 PDF Files Here or Click to Browse</h4>
              <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0' }}>Select 100 or more PDF files. Recommendation: name files like <strong>PAN_EmployeeCode_Name_FY.pdf</strong> to trigger smart parsing.</p>
            </div>

            {uploadSummary && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: 'rgba(30, 41, 59, 0.8)', border: '1px solid #334155', borderRadius: '12px', marginBottom: '2rem' }}>
                <CheckCircle size={20} style={{ color: '#22c55e' }} />
                <div>
                  <h5 style={{ margin: '0', fontSize: '0.95rem', fontWeight: '700' }}>Upload Complete</h5>
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    Uploaded <strong>{uploadSummary.success}</strong> files successfully. Failed: <strong>{uploadSummary.failed}</strong>. Total: <strong>{uploadSummary.total}</strong>.
                  </span>
                </div>
              </div>
            )}

            {/* Queue Table */}
            {uploadQueue.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.95rem', color: '#94a3b8' }}>Selected files in queue: <strong>{uploadQueue.length}</strong></span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button 
                      onClick={handleClearQueue}
                      disabled={uploadingAll}
                      style={{ padding: '0.5rem 1rem', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}
                    >
                      Clear Queue
                    </button>
                    <button 
                      onClick={handleBulkUploadSubmit}
                      disabled={uploadingAll}
                      style={{ padding: '0.5rem 1.25rem', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                      {uploadingAll ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
                      {uploadingAll ? 'Uploading Files...' : 'Upload All Documents'}
                    </button>
                  </div>
                </div>

                <div style={{ overflowX: 'auto', background: '#1e293b', borderRadius: '12px', border: '1px solid #334155', padding: '1rem' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #334155', color: '#94a3b8', fontWeight: '600' }}>
                        <th style={{ padding: '0.5rem', width: '25%' }}>File Name</th>
                        <th style={{ padding: '0.5rem', width: '20%' }}>Employee Name</th>
                        <th style={{ padding: '0.5rem', width: '15%' }}>Employee Code</th>
                        <th style={{ padding: '0.5rem', width: '15%' }}>PAN Number</th>
                        <th style={{ padding: '0.5rem', width: '12%' }}>FY</th>
                        <th style={{ padding: '0.5rem', width: '8%', textAlign: 'center' }}>Status</th>
                        <th style={{ padding: '0.5rem', width: '5%', textAlign: 'center' }}>Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {uploadQueue.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid #334155' }}>
                          {/* File Name */}
                          <td style={{ padding: '0.5rem', color: '#f8fafc', wordBreak: 'break-all' }}>{item.fileName}</td>
                          
                          {/* Employee Name Input */}
                          <td style={{ padding: '0.5rem' }}>
                            <input 
                              type="text" 
                              value={item.employeeName} 
                              onChange={(e) => handleUpdateQueueItemField(item.id, 'employeeName', e.target.value)}
                              disabled={uploadingAll}
                              placeholder="Name"
                              style={{ width: '100%', padding: '0.4rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', outline: 'none' }}
                            />
                          </td>

                          {/* Employee Code Input */}
                          <td style={{ padding: '0.5rem' }}>
                            <input 
                              type="text" 
                              value={item.employeeCode} 
                              onChange={(e) => handleUpdateQueueItemField(item.id, 'employeeCode', e.target.value)}
                              disabled={uploadingAll}
                              placeholder="Code"
                              style={{ width: '100%', padding: '0.4rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', outline: 'none' }}
                            />
                          </td>

                          {/* PAN Input */}
                          <td style={{ padding: '0.5rem' }}>
                            <input 
                              type="text" 
                              value={item.panNumber} 
                              onChange={(e) => handleUpdateQueueItemField(item.id, 'panNumber', e.target.value.toUpperCase())}
                              disabled={uploadingAll}
                              maxLength={10}
                              placeholder="PAN"
                              style={{ width: '100%', padding: '0.4rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', outline: 'none', fontFamily: 'monospace' }}
                            />
                          </td>

                          {/* Financial Year Input */}
                          <td style={{ padding: '0.5rem' }}>
                            <input 
                              type="text" 
                              value={item.financialYear} 
                              onChange={(e) => handleUpdateQueueItemField(item.id, 'financialYear', e.target.value)}
                              disabled={uploadingAll}
                              placeholder="e.g. 2024-25"
                              style={{ width: '100%', padding: '0.4rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', color: '#f8fafc', outline: 'none' }}
                            />
                          </td>

                          {/* Status */}
                          <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                            {item.status === 'pending' && <span style={{ color: '#94a3b8' }}>Queued</span>}
                            {item.status === 'uploading' && (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                                <Loader2 className="animate-spin" size={13} style={{ color: '#3b82f6' }} />
                                <span style={{ fontSize: '0.75rem', color: '#60a5fa' }}>{item.progress}%</span>
                              </div>
                            )}
                            {item.status === 'success' && <span style={{ color: '#22c55e', fontWeight: 'bold' }}>Success</span>}
                            {item.status === 'error' && <span style={{ color: '#ef4444', fontWeight: 'bold' }} title={item.errorMessage}>Failed</span>}
                          </td>

                          {/* Action */}
                          <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                            <button 
                              onClick={() => handleRemoveQueueItem(item.id)}
                              disabled={uploadingAll || item.status === 'success'}
                              style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer' }}
                            >
                              <X size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* EDIT MODAL DIALOG */}
      {editingRecord && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ background: '#1e293b', border: '1px solid #334155', color: '#f8fafc', padding: '2rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: '0', fontSize: '1.25rem', fontWeight: '800' }}>Edit Form-16 Document</h3>
              <button onClick={() => setEditingRecord(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {updateError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '10px', color: '#fca5a5', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <AlertTriangle size={16} />
                <span>{updateError}</span>
              </div>
            )}
            {updateSuccess && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem', background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', borderRadius: '10px', color: '#86efac', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <CheckCircle size={16} />
                <span>{updateSuccess}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              <div>
                <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: '600' }}>Employee Name</label>
                <input 
                  type="text" 
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem', marginTop: '0.35rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', outline: 'none' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: '600' }}>Employee Code</label>
                  <input 
                    type="text" 
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    style={{ width: '100%', padding: '0.6rem', marginTop: '0.35rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: '600' }}>PAN Number</label>
                  <input 
                    type="text" 
                    value={editPan}
                    onChange={(e) => setEditPan(e.target.value.toUpperCase())}
                    maxLength={10}
                    style={{ width: '100%', padding: '0.6rem', marginTop: '0.35rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', outline: 'none', fontFamily: 'monospace' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: '600' }}>Financial Year</label>
                <input 
                  type="text" 
                  value={editFy}
                  onChange={(e) => setEditFy(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem', marginTop: '0.35rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', outline: 'none' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: '600' }}>Replace PDF File (Optional)</label>
                <input 
                  type="file" 
                  accept=".pdf"
                  onChange={(e) => setEditFile(e.target.files[0])}
                  style={{ width: '100%', padding: '0.4rem', marginTop: '0.35rem', color: '#94a3b8' }}
                />
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>Current: {editingRecord.fileName}</span>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem', borderTop: '1px solid #334155', paddingTop: '1rem' }}>
                <button 
                  type="button" 
                  onClick={() => setEditingRecord(null)}
                  disabled={updating}
                  style={{ padding: '0.5rem 1rem', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={updating}
                  style={{ padding: '0.5rem 1.25rem', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  {updating && <Loader2 className="animate-spin" size={14} />}
                  Save Changes
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', fontSize: '0.85rem', borderTop: '1px solid #1e293b' }}>
        &copy; {new Date().getFullYear()} Government Hospital Virudhachalam. All rights reserved.
      </footer>
    </div>
  );
};

export default Form16AdminDashboard;
