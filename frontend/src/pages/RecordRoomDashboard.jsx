import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, LayoutDashboard, FileText, Mail, Archive, ClipboardList, Database,
  LogOut, Search, Plus, Trash2, Edit3, CheckCircle, AlertTriangle,
  FileSpreadsheet, FileDown, Users, Settings, RefreshCw, ArrowLeftRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const saveAs = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const RecordRoomDashboard = () => {
  const navigate = useNavigate();

  // --- STATE VARIABLES ---
  const [activeTab, setActiveTab] = useState('DASHBOARD');
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  
  // Masters Data
  const [recordTypes, setRecordTypes] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [receivers, setReceivers] = useState([]);

  // Entries and Issues
  const [entries, setEntries] = useState([]);
  const [auditTrails, setAuditTrails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  // New Record Form State
  const [recordForm, setRecordForm] = useState({
    type: 'RECORD',
    department: '',
    recordName: '',
    letterNumber: '',
    recordMaintainedBy: '',
    designation: '',
    startDate: '',
    endDate: '',
    receivedDate: new Date().toISOString().split('T')[0],
    retentionCategory: '3 Years',
    proceedingsNumber: '',
    disposalOrderNumber: '',
    disposalOffice: '',
    remarks: '',
    almirahNumber: '',
    rackNumber: '',
    shelfNumber: '',
    boxNumber: '',
    bundleNumber: ''
  });

  // Location suggestions state
  const [locationSuggestions, setLocationSuggestions] = useState(null);

  // Search Filter State
  const [filterText, setFilterText] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Active Selected Almirah for storage details
  const [selectedAlmirah, setSelectedAlmirah] = useState(null);
  const [almirahRecords, setAlmirahRecords] = useState([]);

  // Issue Form State
  const [selectedRecordForIssue, setSelectedRecordForIssue] = useState(null);
  const [issueForm, setIssueForm] = useState({
    receiverId: '',
    receiverName: '',
    receiverDesignation: '',
    receiverOffice: '',
    receiverAddress: '',
    receiverPhone: '',
    purpose: '',
    expectedReturnDate: '',
    remarks: ''
  });

  // Receive Form State
  const [selectedRecordForReceive, setSelectedRecordForReceive] = useState(null);
  const [receiveForm, setReceiveForm] = useState({
    receiveDate: new Date().toISOString().split('T')[0],
    receivedBy: '',
    remarks: ''
  });

  // Master Setup additions
  const [newTypeName, setNewTypeName] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [newReceiver, setNewReceiver] = useState({
    name: '', designation: '', office: '', officeAddress: '', mobileNumber: '', email: ''
  });

  // Audit and history
  const [historyRecordId, setHistoryRecordId] = useState(null);
  const [issueHistory, setIssueHistory] = useState([]);

  // Admin-Only Default Password Settings (Temporary – Testing Only)
  const isRecordRoomAdmin = user?.role === 'ADMIN' && user?.username === 'Admin';
  const [adminPwForm, setAdminPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [adminPwMsg, setAdminPwMsg] = useState({ type: '', text: '' });

  const handleUpdateAdminDefaultPassword = (e) => {
    e.preventDefault();
    if (!isRecordRoomAdmin) {
      setAdminPwMsg({ type: 'error', text: 'Admin-க்கு மட்டுமே Default Password Settings அனுமதி உள்ளது.' });
      return;
    }
    const activePw = localStorage.getItem('recordRoomAdminPassword') || 'Admin';
    if (adminPwForm.currentPassword !== activePw) {
      setAdminPwMsg({ type: 'error', text: 'தற்போதைய கடவுச்சொல் தவறானது (Case-sensitive) / Current password does not match.' });
      return;
    }
    if (!adminPwForm.newPassword || adminPwForm.newPassword.length < 4) {
      setAdminPwMsg({ type: 'error', text: 'புதிய கடவுச்சொல் குறைந்தது 4 எழுத்துக்கள் இருக்க வேண்டும்.' });
      return;
    }
    if (adminPwForm.newPassword !== adminPwForm.confirmPassword) {
      setAdminPwMsg({ type: 'error', text: 'புதிய கடவுச்சொற்கள் பொருந்தவில்லை / New passwords do not match.' });
      return;
    }
    localStorage.setItem('recordRoomAdminPassword', adminPwForm.newPassword);
    setAdminPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setAdminPwMsg({ type: 'success', text: 'Admin Default Password வெற்றிகரமாக மாற்றப்பட்டது! (Case-sensitive)' });
  };

  const handleResetAdminDefaultPassword = () => {
    if (!isRecordRoomAdmin) return;
    localStorage.setItem('recordRoomAdminPassword', 'Admin');
    setAdminPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setAdminPwMsg({ type: 'success', text: 'Default Password மீண்டும் "Admin" (Temporary – Testing Only) என அமைக்கப்பட்டது.' });
  };

  // Autocomplete state for Record Name
  const [recordNameSearch, setRecordNameSearch] = useState('');
  const [showRecordDropdown, setShowRecordDropdown] = useState(false);
  const recordDropdownRef = useRef(null);

  useEffect(() => {
    setRecordNameSearch(recordForm.recordName || '');
  }, [recordForm.recordName]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (recordDropdownRef.current && !recordDropdownRef.current.contains(e.target)) {
        setShowRecordDropdown(false);
        const matches = recordTypes.some(t => t.name === recordNameSearch);
        if (!matches) {
          setRecordNameSearch(recordForm.recordName || '');
        }
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [recordNameSearch, recordForm.recordName, recordTypes]);

  // --- INITIAL CHECK & LOAD ---
  useEffect(() => {
    const savedToken = localStorage.getItem('recordRoomToken');
    const savedUsername = localStorage.getItem('recordRoomUsername');
    const savedRole = localStorage.getItem('recordRoomRole');
    const savedName = localStorage.getItem('recordRoomName');

    if (!savedToken) {
      navigate('/record-room-login');
      return;
    }

    setToken(savedToken);
    setUser({ username: savedUsername, role: savedRole, name: savedName });

    fetchData(savedToken);
  }, []);

  const fetchData = async (jwtToken) => {
    setLoading(true);
    try {
      const headers = {
        'Authorization': `Bearer ${jwtToken}`,
        'username': localStorage.getItem('recordRoomUsername') || 'admin'
      };

      // Fetch Masters
      const mastersRes = await fetch(`${API_BASE_URL}/api/record-room/masters`, { headers });
      if (mastersRes.ok) {
        const data = await mastersRes.json();
        setRecordTypes(data.recordTypes || []);
        setDepartments(data.departments || []);
        setReceivers(data.receivers || []);
      }

      // Fetch Entries
      const entriesRes = await fetch(`${API_BASE_URL}/api/record-room/entries`, { headers });
      if (entriesRes.ok) {
        const data = await entriesRes.json();
        setEntries(data || []);
      }

      // Fetch Audit Trails
      const auditRes = await fetch(`${API_BASE_URL}/api/record-room/audit-trails`, { headers });
      if (auditRes.ok) {
        const data = await auditRes.json();
        setAuditTrails(data || []);
      }

      // Fetch Latest Location to suggest
      const locRes = await fetch(`${API_BASE_URL}/api/record-room/latest-location`, { headers });
      if (locRes.ok) {
        const loc = await locRes.json();
        setLocationSuggestions(loc);
      }

    } catch (err) {
      setError('Failed to sync data with server');
    } finally {
      setLoading(false);
    }
  };

  // Pre-fill location fields
  const applySuggestedLocation = () => {
    if (locationSuggestions) {
      setRecordForm(prev => ({
        ...prev,
        almirahNumber: locationSuggestions.almirahNumber || '',
        boxNumber: locationSuggestions.boxNumber || '',
        rackNumber: locationSuggestions.rackNumber || '',
        shelfNumber: locationSuggestions.shelfNumber || '',
        bundleNumber: locationSuggestions.bundleNumber || ''
      }));
      showToast('Previous location suggestions applied!');
    }
  };

  const showToast = (msg, isError = false) => {
    if (isError) {
      setError(msg);
      setTimeout(() => setError(null), 4000);
    } else {
      setMessage(msg);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('recordRoomToken');
    localStorage.removeItem('recordRoomUsername');
    localStorage.removeItem('recordRoomRole');
    localStorage.removeItem('recordRoomName');
    navigate('/');
  };

  // --- SUBMIT NEW ENTRY ---
  const handleSaveEntry = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-room/entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'username': user.username
        },
        body: JSON.stringify(recordForm)
      });

      const data = await response.json();
      if (response.ok) {
        showToast('Entry saved successfully!');
        // Reset form
        setRecordForm(prev => ({
          ...prev,
          type: 'RECORD',
          recordName: '',
          letterNumber: '',
          recordMaintainedBy: '',
          designation: '',
          startDate: '',
          endDate: '',
          remarks: ''
        }));
        fetchData(token);
      } else {
        showToast(data.message || 'Validation error', true);
      }
    } catch (err) {
      showToast('Network error while saving entry', true);
    } finally {
      setLoading(false);
    }
  };

  // --- ISSUE RECORD ---
  const handleIssueRecordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecordForIssue) return;
    const maxDate = new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0];
    if (issueForm.expectedReturnDate > maxDate) {
      showToast('Maximum return duration is 10 days! / திரும்ப வழங்குவதற்கான கால வரம்பு அதிகபட்சம் 10 நாட்கள்!', true);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-room/entries/${selectedRecordForIssue.id}/issue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'username': user.username
        },
        body: JSON.stringify(issueForm)
      });

      if (response.ok) {
        showToast('Record issued successfully!');
        setSelectedRecordForIssue(null);
        setIssueForm({
          receiverId: '', receiverName: '', receiverDesignation: '', receiverOffice: '',
          receiverAddress: '', receiverPhone: '', purpose: '', expectedReturnDate: '', remarks: ''
        });
        fetchData(token);
      } else {
        const data = await response.json();
        showToast(data.message || 'Failed to issue record', true);
      }
    } catch (err) {
      showToast('Network error while issuing', true);
    } finally {
      setLoading(false);
    }
  };

  // --- RECEIVE RECORD ---
  const handleReceiveRecordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecordForReceive) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-room/entries/${selectedRecordForReceive.id}/receive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'username': user.username
        },
        body: JSON.stringify(receiveForm)
      });

      if (response.ok) {
        showToast('Record received back into record room!');
        setSelectedRecordForReceive(null);
        setReceiveForm({
          receiveDate: new Date().toISOString().split('T')[0],
          receivedBy: '',
          remarks: ''
        });
        fetchData(token);
      } else {
        const data = await response.json();
        showToast(data.message || 'Failed to receive record', true);
      }
    } catch (err) {
      showToast('Network error while receiving', true);
    } finally {
      setLoading(false);
    }
  };

  // --- AUDIT HISTORY MODAL ---
  const openHistory = async (recordId) => {
    setHistoryRecordId(recordId);
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/entries/${recordId}/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setIssueHistory(data || []);
      }
    } catch (err) {
      showToast('Could not fetch history logs', true);
    }
  };

  // --- EXPORT TO EXCEL ---
  const handleExportExcel = () => {
    const dataToExport = filteredEntries().map(e => ({
      'Serial No': e.id,
      'Type': e.type,
      'Department': e.department,
      'Record Name': e.recordName || '—',
      'Letter Number': e.letterNumber || '—',
      'Maintained By': e.recordMaintainedBy || '—',
      'Designation': e.designation || '—',
      'Period Start': e.startDate || '—',
      'Period End': e.endDate || '—',
      'Received Date': e.receivedDate || '—',
      'Retention': e.retentionCategory || '—',
      'Destruction Due': e.destructionDueDate || 'Permanent',
      'Status': e.status,
      'Almirah': e.almirahNumber || '—',
      'Box': e.boxNumber || '—'
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Records");
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8"});
    saveAs(data, `Record_Room_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // --- EXPORT TO PDF ---
  const handleExportPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    doc.text("Government Hospital, Virudhachalam", 14, 15);
    doc.text("Record Room Management Register", 14, 22);

    const headers = [["Sl.No", "Type", "Department", "Record/Letter Name", "Period", "Location", "Status"]];
    const data = filteredEntries().map(e => [
      e.id,
      e.type,
      e.department,
      e.type === 'LETTER' ? e.letterNumber : e.recordName,
      e.type === 'LETTER' ? '—' : `${e.startDate} to ${e.endDate}`,
      `Alm: ${e.almirahNumber || '—'} / Box: ${e.boxNumber || '—'}`,
      e.status
    ]);

    doc.autoTable({
      head: headers,
      body: data,
      startY: 28,
      theme: 'grid',
      styles: { fontSize: 9 }
    });

    doc.save(`Record_Room_Register_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // --- DATA BACKUP DOWNLOAD ---
  const handleDownloadBackup = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/backup`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
        saveAs(blob, `RecordRoom_Backup_${new Date().toISOString().split('T')[0]}.json`);
        showToast('Database backup downloaded successfully!');
      }
    } catch (err) {
      showToast('Failed to download database backup', true);
    }
  };

  // --- DATA RESTORE UPLOAD ---
  const handleUploadRestore = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const json = JSON.parse(evt.target.result);
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/api/record-room/restore`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'username': user.username
          },
          body: JSON.stringify(json)
        });

        if (res.ok) {
          showToast('Database restored successfully from backup!');
          fetchData(token);
        } else {
          showToast('Failed to parse and restore backup file', true);
        }
      } catch (err) {
        showToast('Error reading backup file payload', true);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
  };

  // --- MASTER ACTION HANDLERS ---
  const handleAddRecordType = async (e) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-record-types`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name: newTypeName.trim() })
      });
      if (res.ok) {
        setNewTypeName('');
        fetchData(token);
        showToast('Record Type added successfully!');
      } else {
        const data = await res.json();
        showToast(data.message || 'Error adding record type', true);
      }
    } catch (err) {
      showToast('Network error', true);
    }
  };

  const handleDeleteRecordType = async (id) => {
    if (!window.confirm('Delete this register type?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-record-types/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchData(token);
        showToast('Deleted successfully');
      }
    } catch (err) {
      showToast('Error deleting', true);
    }
  };

  const handleAddDept = async (e) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-departments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name: newDeptName.trim() })
      });
      if (res.ok) {
        setNewDeptName('');
        fetchData(token);
        showToast('Department added successfully!');
      } else {
        const data = await res.json();
        showToast(data.message || 'Error adding department', true);
      }
    } catch (err) {
      showToast('Network error', true);
    }
  };

  const handleDeleteDept = async (id) => {
    if (!window.confirm('Delete this department?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-departments/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchData(token);
        showToast('Deleted successfully');
      }
    } catch (err) {
      showToast('Error deleting', true);
    }
  };

  const handleAddReceiver = async (e) => {
    e.preventDefault();
    if (!newReceiver.name || !newReceiver.mobileNumber) {
      showToast('Name and Mobile Number are required', true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-receivers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(newReceiver)
      });
      if (res.ok) {
        setNewReceiver({ name: '', designation: '', office: '', officeAddress: '', mobileNumber: '', email: '' });
        fetchData(token);
        showToast('Receiver added successfully!');
      }
    } catch (err) {
      showToast('Network error', true);
    }
  };

  const handleDeleteReceiver = async (id) => {
    if (!window.confirm('Delete this receiver?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/record-room/master-receivers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchData(token);
        showToast('Deleted successfully');
      }
    } catch (err) {
      showToast('Error deleting', true);
    }
  };

  // --- HELPER FILTER LOGIC ---
  const filteredEntries = () => {
    let list = [...entries];
    if (filterText) {
      const query = filterText.toLowerCase();
      list = list.filter(e => 
        (e.id && String(e.id).includes(query)) ||
        (e.recordName && e.recordName.toLowerCase().includes(query)) ||
        (e.letterNumber && e.letterNumber.toLowerCase().includes(query)) ||
        (e.proceedingsNumber && e.proceedingsNumber.toLowerCase().includes(query)) ||
        (e.disposalOrderNumber && e.disposalOrderNumber.toLowerCase().includes(query))
      );
    }
    if (filterDept) {
      list = list.filter(e => e.department === filterDept);
    }
    if (filterType) {
      list = list.filter(e => e.type === filterType);
    }
    if (filterStatus) {
      if (filterStatus === 'ISSUED_ALL') {
        list = list.filter(e => e.status === 'ISSUED' || e.status === 'OVERDUE');
      } else if (filterStatus === 'STOCK_ALL') {
        list = list.filter(e => e.status === 'AVAILABLE' || e.status === 'PERMANENT');
      } else {
        list = list.filter(e => e.status === filterStatus);
      }
    }
    return list;
  };

  // --- STATS COMPUTATION ---
  const stats = {
    totalRecords: entries.filter(e => e.type === 'RECORD').length,
    totalLetters: entries.filter(e => e.type === 'LETTER').length,
    issuedRecords: entries.filter(e => e.status === 'ISSUED' || e.status === 'OVERDUE').length,
    permanentRecords: entries.filter(e => e.status === 'PERMANENT').length,
    dueForDestruction: entries.filter(e => {
      if (!e.destructionDueDate) return false;
      return new Date(e.destructionDueDate) <= new Date();
    }).length
  };

  // --- ALMIRAH MAP HELPER ---
  const getAlmirahStatus = (alm) => {
    const almRecords = entries.filter(e => e.almirahNumber && e.almirahNumber.toUpperCase().trim() === alm);
    if (almRecords.length === 0) return 'empty';
    
    // Check if any is overdue
    if (almRecords.some(e => e.status === 'OVERDUE')) return 'overdue';
    // Check if any is issued
    if (almRecords.some(e => e.status === 'ISSUED')) return 'issued';
    // Check if any is permanent
    if (almRecords.some(e => e.status === 'PERMANENT')) return 'permanent';
    
    return 'available';
  };

  const handleAlmirahClick = (alm) => {
    const almRecords = entries.filter(e => e.almirahNumber && e.almirahNumber.toUpperCase().trim() === alm);
    setSelectedAlmirah(alm);
    setAlmirahRecords(almRecords);
  };

  const almirahGrid = [
    ['A1', 'A2', 'A3', 'A4'],
    ['B1', 'B2', 'B3', 'B4'],
    ['C1', 'C2', 'C3', 'C4']
  ];

  return (
    <div className="rr-dashboard-container">
      <style>{`
        .rr-dashboard-container {
          display: flex;
          min-height: 100vh;
          font-family: 'Outfit', sans-serif;
          background-color: #0f172a;
          color: #f8fafc;
        }

        /* Autocomplete search field */
        .rr-autocomplete-container {
          position: relative;
          width: 100%;
        }
        .rr-autocomplete-container input {
          width: 100%;
          padding: 0.75rem 1rem;
          background-color: #1e293b;
          border: 1px solid #475569;
          border-radius: 0.5rem;
          color: #f8fafc;
          font-family: inherit;
          font-size: 0.95rem;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .rr-autocomplete-container input:focus {
          border-color: #0d9488;
          box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.2);
        }
        .rr-autocomplete-dropdown {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          z-index: 100;
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 0.5rem;
          max-height: 220px;
          overflow-y: auto;
          margin-top: 0.25rem;
          padding: 0.5rem 0;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
          list-style: none;
        }
        .rr-autocomplete-dropdown li {
          padding: 0.6rem 1rem;
          cursor: pointer;
          font-size: 0.9rem;
          color: #cbd5e1;
          transition: background-color 0.15s, color 0.15s;
        }
        .rr-autocomplete-dropdown li:hover {
          background-color: #0d9488;
          color: #ffffff;
        }
        .rr-autocomplete-dropdown li.selected {
          background-color: #115e59;
          color: #ffffff;
          font-weight: 600;
        }
        .rr-autocomplete-no-match {
          padding: 0.6rem 1rem;
          color: #64748b !important;
          font-style: italic;
          cursor: default !important;
          background-color: transparent !important;
        }

        /* Sidebar navigation */
        .rr-sidebar {
          width: 260px;
          background-color: #1e293b;
          border-right: 1px solid #334155;
          display: flex;
          flex-direction: column;
          padding: 1.5rem 1rem;
        }
        .rr-logo-area {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding-bottom: 2rem;
          border-bottom: 1px solid #334155;
          margin-bottom: 1.5rem;
        }
        .rr-logo-icon {
          color: #38bdf8;
        }
        .rr-logo-title {
          font-weight: 700;
          font-size: 1.1rem;
          letter-spacing: 0.5px;
          color: #38bdf8;
        }
        .rr-nav-list {
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          flex-grow: 1;
        }
        .rr-nav-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.75rem 1rem;
          border-radius: 8px;
          cursor: pointer;
          color: #94a3b8;
          font-weight: 500;
          transition: all 0.2s ease;
        }
        .rr-nav-item:hover {
          background-color: #334155;
          color: #f8fafc;
        }
        .rr-nav-item.active {
          background-color: #0284c7;
          color: #ffffff;
        }

        /* Main Workspace */
        .rr-workspace {
          flex-grow: 1;
          padding: 2rem;
          display: flex;
          flex-direction: column;
          gap: 2rem;
          overflow-y: auto;
          max-height: 100vh;
        }
        .rr-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .rr-header-title h1 {
          font-size: 1.8rem;
          font-weight: 700;
          margin: 0;
        }
        .rr-header-title p {
          color: #94a3b8;
          margin: 0.25rem 0 0 0;
        }
        .rr-user-badge {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          background-color: #1e293b;
          padding: 0.5rem 1rem;
          border-radius: 30px;
          border: 1px solid #334155;
        }

        /* Summary Cards */
        .rr-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1.5rem;
        }
        .rr-stat-card {
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 12px;
          padding: 1.5rem;
          display: flex;
          align-items: center;
          gap: 1.25rem;
          transition: transform 0.2s;
        }
        .rr-stat-card:hover {
          transform: translateY(-3px);
        }
        .rr-stat-icon-wrapper {
          width: 50px;
          height: 50px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .rr-stat-value {
          font-size: 1.8rem;
          font-weight: 700;
          line-height: 1.2;
        }
        .rr-stat-label {
          color: #94a3b8;
          font-size: 0.9rem;
          margin-top: 0.25rem;
        }

        /* Storage Map Layout */
        .rr-storage-panel {
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 12px;
          padding: 1.5rem;
        }
        .rr-almirah-grid {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          margin-top: 1.5rem;
        }
        .rr-almirah-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1rem;
        }
        .rr-almirah-card {
          border-radius: 8px;
          padding: 1.5rem;
          text-align: center;
          cursor: pointer;
          font-weight: 700;
          font-size: 1.2rem;
          border: 2px solid transparent;
          transition: all 0.2s ease;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.5rem;
        }
        .rr-almirah-card:hover {
          transform: scale(1.03);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        }

        /* Almirah statuses */
        .alm-empty {
          background-color: #334155;
          color: #64748b;
        }
        .alm-available {
          background-color: #064e3b;
          color: #34d399;
          border-color: #059669;
        }
        .alm-issued {
          background-color: #7f1d1d;
          color: #fca5a5;
          border-color: #dc2626;
        }
        .alm-overdue {
          background-color: #78350f;
          color: #fcd34d;
          border-color: #d97706;
        }
        .alm-permanent {
          background-color: #1e3a8a;
          color: #93c5fd;
          border-color: #2563eb;
        }

        /* Legend items */
        .rr-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 1.5rem;
          margin-top: 1rem;
          padding-top: 1rem;
          border-top: 1px solid #334155;
          font-size: 0.85rem;
        }
        .rr-legend-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .rr-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          display: inline-block;
        }

        /* Forms and content panels */
        .rr-panel {
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 12px;
          padding: 2rem;
        }
        .rr-form {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.5rem;
        }
        .rr-form-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .rr-form-group.full-width {
          grid-column: 1 / -1;
        }
        .rr-form-group label {
          font-weight: 600;
          font-size: 0.95rem;
          color: #cbd5e1;
        }
        .rr-form-group input, .rr-form-group select, .rr-form-group textarea {
          background-color: #0f172a;
          border: 1px solid #334155;
          border-radius: 6px;
          padding: 0.75rem 1rem;
          color: #f8fafc;
          font-size: 1rem;
          outline: none;
          transition: border-color 0.2s;
        }
        .rr-form-group input:focus, .rr-form-group select:focus, .rr-form-group textarea:focus {
          border-color: #0284c7;
        }
        .rr-btn-container {
          display: flex;
          gap: 1rem;
          margin-top: 1rem;
          grid-column: 1 / -1;
        }
        .rr-btn {
          padding: 0.75rem 1.5rem;
          border-radius: 6px;
          font-weight: 600;
          cursor: pointer;
          border: none;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
        .rr-btn-primary {
          background-color: #0284c7;
          color: #ffffff;
        }
        .rr-btn-primary:hover {
          background-color: #0369a1;
        }
        .rr-btn-secondary {
          background-color: #475569;
          color: #ffffff;
        }
        .rr-btn-secondary:hover {
          background-color: #334155;
        }

        /* Toast Messages */
        .rr-toast {
          position: fixed;
          top: 20px;
          right: 20px;
          padding: 1rem 1.5rem;
          border-radius: 8px;
          font-weight: 600;
          z-index: 1000;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          animation: slideIn 0.3s ease-out;
        }
        .rr-toast-success {
          background-color: #064e3b;
          border: 1px solid #059669;
          color: #34d399;
        }
        .rr-toast-error {
          background-color: #7f1d1d;
          border: 1px solid #dc2626;
          color: #fca5a5;
        }

        /* Modal Overlay styles */
        .rr-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: rgba(0, 0, 0, 0.75);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 500;
        }
        .rr-modal-content {
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 12px;
          width: 90%;
          max-width: 650px;
          max-height: 85vh;
          overflow-y: auto;
          padding: 2rem;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        /* Search Filter bar */
        .rr-filter-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 8px;
          padding: 1rem;
          align-items: center;
        }

        /* Tables */
        .rr-table-container {
          background-color: #1e293b;
          border: 1px solid #334155;
          border-radius: 12px;
          overflow-x: auto;
        }
        .rr-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        .rr-table th {
          background-color: #0f172a;
          padding: 1rem;
          font-weight: 600;
          color: #94a3b8;
          border-bottom: 2px solid #334155;
        }
        .rr-table td {
          padding: 1rem;
          border-bottom: 1px solid #334155;
        }
        .status-badge {
          display: inline-block;
          padding: 0.25rem 0.5rem;
          border-radius: 4px;
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
        }
        .status-available { background-color: rgba(16, 185, 129, 0.15); color: #10b981; }
        .status-issued { background-color: rgba(239, 68, 68, 0.15); color: #ef4444; }
        .status-overdue { background-color: rgba(245, 158, 11, 0.15); color: #f59e0b; }
        .status-permanent { background-color: rgba(59, 130, 246, 0.15); color: #3b82f6; }

        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>

      {/* TOASTS */}
      {message && <div className="rr-toast rr-toast-success"><CheckCircle size={20} /> {message}</div>}
      {error && <div className="rr-toast rr-toast-error"><AlertTriangle size={20} /> {error}</div>}

      {/* SIDEBAR NAVIGATION */}
      <div className="rr-sidebar">
        <div className="rr-logo-area">
          <Archive className="rr-logo-icon" size={24} />
          <span className="rr-logo-title">RECORD ROOM</span>
        </div>
        <div className="rr-nav-list">
          <div className={`rr-nav-item ${activeTab === 'DASHBOARD' ? 'active' : ''}`} onClick={() => { setActiveTab('DASHBOARD'); setSelectedAlmirah(null); }}>
            <LayoutDashboard size={18} /> Dashboard
          </div>
          <div className={`rr-nav-item ${activeTab === 'NEW_RECORD' ? 'active' : ''}`} onClick={() => setActiveTab('NEW_RECORD')}>
            <Plus size={18} /> Add Record / Letter
          </div>
          <div className={`rr-nav-item ${activeTab === 'SEARCH' ? 'active' : ''}`} onClick={() => setActiveTab('SEARCH')}>
            <Search size={18} /> Search Register
          </div>
          <div className={`rr-nav-item ${activeTab === 'REPORTS' ? 'active' : ''}`} onClick={() => setActiveTab('REPORTS')}>
            <FileText size={18} /> Reports Panel
          </div>
          <div className={`rr-nav-item ${activeTab === 'MASTERS' ? 'active' : ''}`} onClick={() => setActiveTab('MASTERS')}>
            <Settings size={18} /> Master Setup
          </div>
          <div className={`rr-nav-item ${activeTab === 'AUDIT_TRAIL' ? 'active' : ''}`} onClick={() => setActiveTab('AUDIT_TRAIL')}>
            <ClipboardList size={18} /> Audit Trails
          </div>
          <div className={`rr-nav-item ${activeTab === 'BACKUP' ? 'active' : ''}`} onClick={() => setActiveTab('BACKUP')}>
            <Database size={18} /> Backup &amp; Restore
          </div>
          {isRecordRoomAdmin && (
            <div className={`rr-nav-item ${activeTab === 'PASSWORD_SETTINGS' ? 'active' : ''}`} onClick={() => setActiveTab('PASSWORD_SETTINGS')}>
              <Settings size={18} /> Default Password Settings
            </div>
          )}
        </div>
        <div className="rr-nav-item" onClick={handleLogout} style={{ marginTop: 'auto', borderTop: '1px solid #334155', paddingTop: '1rem' }}>
          <LogOut size={18} /> Log Out
        </div>
      </div>

      {/* WORKSPACE AREA */}
      <div className="rr-workspace">
        <div className="rr-header">
          <div className="rr-header-title">
            <h1>Government Hospital, Virudhachalam</h1>
            <p>Digital Record Room Management System (பதிவறை மேலாண்மை)</p>
          </div>
          <div className="rr-user-badge">
            <Users size={16} style={{ color: '#0284c7' }} />
            <span>{user?.name} ({user?.role})</span>
          </div>
        </div>

        {/* LOADING INDICATOR */}
        {loading && <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8' }}><RefreshCw className="animate-spin" size={16} /> Syncing database...</div>}

        {/* ADMIN-ONLY DEFAULT PASSWORD SETTINGS */}
        {activeTab === 'PASSWORD_SETTINGS' && isRecordRoomAdmin && (
          <div style={{ maxWidth: '560px', backgroundColor: '#ffffff', borderRadius: '0.85rem', padding: '1.5rem', boxShadow: '0 4px 16px rgba(15,23,42,0.08)', border: '1px solid #e2e8f0' }}>
            <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
              Admin Default Password Settings
            </h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#475569', fontWeight: 600 }}>
              Temporary – Testing Only (Admin-க்கு மட்டுமே அனுமதி • Username &amp; Password இரண்டும் Case-sensitive)
            </p>
            {adminPwMsg.text && (
              <div style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '0.45rem',
                marginBottom: '1rem',
                fontSize: '0.86rem',
                fontWeight: 700,
                backgroundColor: adminPwMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
                color: adminPwMsg.type === 'success' ? '#15803d' : '#b91c1c',
                border: `1px solid ${adminPwMsg.type === 'success' ? '#86efac' : '#fca5a5'}`
              }}>
                {adminPwMsg.text}
              </div>
            )}
            <form onSubmit={handleUpdateAdminDefaultPassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem' }}>
                  Current Password (Case-sensitive) *
                </label>
                <input
                  type="password"
                  value={adminPwForm.currentPassword}
                  onChange={(e) => setAdminPwForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                  placeholder="Enter current password (default: Admin)"
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem' }}>
                  New Password (Case-sensitive) *
                </label>
                <input
                  type="password"
                  value={adminPwForm.newPassword}
                  onChange={(e) => setAdminPwForm(prev => ({ ...prev, newPassword: e.target.value }))}
                  placeholder="Enter new password"
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.25rem' }}>
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  value={adminPwForm.confirmPassword}
                  onChange={(e) => setAdminPwForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  placeholder="Re-enter new password"
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' }}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                <button type="submit" className="rr-btn rr-btn-primary">
                  Update Default Password
                </button>
                <button type="button" className="rr-btn rr-btn-secondary" onClick={handleResetAdminDefaultPassword}>
                  Reset to Default (Admin)
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 1. DASHBOARD OVERVIEW */}
        {activeTab === 'DASHBOARD' && !selectedAlmirah && (
          <>
            {/* Stats Cards */}
            <div className="rr-stats-grid">
              <div className="rr-stat-card">
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
                  <Archive size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{stats.totalRecords}</div>
                  <div className="rr-stat-label">Total Registers</div>
                </div>
              </div>
              <div className="rr-stat-card">
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(168, 85, 247, 0.15)', color: '#a855f7' }}>
                  <Mail size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{stats.totalLetters}</div>
                  <div className="rr-stat-label">Letters Catalogued</div>
                </div>
              </div>
              <div className="rr-stat-card">
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
                  <ArrowLeftRight size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{stats.issuedRecords}</div>
                  <div className="rr-stat-label">Issued / Outward</div>
                </div>
              </div>
              <div className="rr-stat-card">
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{stats.dueForDestruction}</div>
                  <div className="rr-stat-label">Due for Destruction</div>
                </div>
              </div>
            </div>

            {/* Storage Almirah Map */}
            <div className="rr-storage-panel">
              <h2 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Database size={18} style={{ color: '#0284c7' }} /> Record Room Visual Storage Map (Almirah Grid)
              </h2>

              <div className="rr-almirah-grid">
                {almirahGrid.map((row, rIdx) => (
                  <div className="rr-almirah-row" key={rIdx}>
                    {row.map(alm => {
                      const status = getAlmirahStatus(alm);
                      return (
                        <div
                          className={`rr-almirah-card alm-${status}`}
                          key={alm}
                          onClick={() => handleAlmirahClick(alm)}
                        >
                          <Database size={24} />
                          <span>Almirah {alm}</span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', opacity: 0.8 }}>
                            {status === 'empty' ? 'No Records' : status.toUpperCase()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Status Color Code legends */}
              <div className="rr-legend">
                <div className="rr-legend-item"><span className="rr-dot" style={{ backgroundColor: '#059669' }}></span> Available in Record Room (🟢)</div>
                <div className="rr-legend-item"><span className="rr-dot" style={{ backgroundColor: '#dc2626' }}></span> Temporarily Issued (🔴)</div>
                <div className="rr-legend-item"><span className="rr-dot" style={{ backgroundColor: '#d97706' }}></span> Overdue for Return (🟡)</div>
                <div className="rr-legend-item"><span className="rr-dot" style={{ backgroundColor: '#2563eb' }}></span> Permanent Preservation (🔵)</div>
                <div className="rr-legend-item"><span className="rr-dot" style={{ backgroundColor: '#334155' }}></span> Empty Almirah (⚫)</div>
              </div>
            </div>
          </>
        )}

        {/* 1.1 ALMIRAH DETAILED VIEW */}
        {activeTab === 'DASHBOARD' && selectedAlmirah && (
          <div className="rr-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Almirah {selectedAlmirah} - Stored Records List</h2>
              <button className="rr-btn rr-btn-secondary" onClick={() => setSelectedAlmirah(null)}>
                Back to Grid Map
              </button>
            </div>
            
            <div className="rr-table-container">
              <table className="rr-table">
                <thead>
                  <tr>
                    <th>Serial No</th>
                    <th>Type</th>
                    <th>Record / Letter Details</th>
                    <th>Department</th>
                    <th>Rack / Shelf / Box</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {almirahRecords.length === 0 ? (
                    <tr><td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8' }}>No records found in this Almirah.</td></tr>
                  ) : (
                    almirahRecords.map(e => (
                      <tr key={e.id}>
                        <td style={{ fontWeight: 'bold' }}>{e.id}</td>
                        <td>{e.type}</td>
                        <td>
                          {e.type === 'LETTER' ? (
                            <div><strong>Letter No:</strong> {e.letterNumber}</div>
                          ) : (
                            <div><strong>{e.recordName}</strong><br /><span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{e.startDate} to {e.endDate}</span></div>
                          )}
                        </td>
                        <td>{e.department}</td>
                        <td>R: {e.rackNumber || '—'} / S: {e.shelfNumber || '—'} / B: {e.boxNumber || '—'}</td>
                        <td>
                          <span className={`status-badge status-${e.status.toLowerCase()}`}>
                            {e.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            {e.status === 'AVAILABLE' && (
                              <button className="rr-btn rr-btn-primary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => { setSelectedRecordForIssue(e); setIssueForm(prev => ({ ...prev, expectedReturnDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0] })); }}>
                                Issue
                              </button>
                            )}
                            {(e.status === 'ISSUED' || e.status === 'OVERDUE') && (
                              <button className="rr-btn rr-btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem', backgroundColor: '#eab308' }} onClick={() => setSelectedRecordForReceive(e)}>
                                Receive Back
                              </button>
                            )}
                            <button className="rr-btn rr-btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => openHistory(e.id)}>History</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. ADD NEW RECORD / LETTER */}
        {activeTab === 'NEW_RECORD' && (
          <div className="rr-panel">
            <h2>Add New Entry to Record Room</h2>
            <form onSubmit={handleSaveEntry} className="rr-form" style={{ marginTop: '1.5rem' }}>
              <div className="rr-form-group">
                <label>Entry Type *</label>
                <select value={recordForm.type} onChange={(e) => setRecordForm({ ...recordForm, type: e.target.value })}>
                  <option value="RECORD">Register / Record Book</option>
                  <option value="LETTER">Official Letter (Incoming/Outgoing)</option>
                </select>
              </div>

              <div className="rr-form-group">
                <label>Department *</label>
                <select value={recordForm.department} onChange={(e) => setRecordForm({ ...recordForm, department: e.target.value })} required>
                  <option value="">Select Department</option>
                  {departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
              </div>

              {recordForm.type === 'RECORD' ? (
                <div className="rr-form-group">
                  <label>Record Name (Register Title) *</label>
                  <div className="rr-autocomplete-container" ref={recordDropdownRef}>
                    <input
                      type="text"
                      placeholder="Type register title or select from list..."
                      value={recordNameSearch}
                      onChange={(e) => {
                        setRecordNameSearch(e.target.value);
                        setShowRecordDropdown(true);
                        const exactMatch = recordTypes.find(
                          t => t.name.toLowerCase() === e.target.value.toLowerCase()
                        );
                        if (exactMatch) {
                          setRecordForm({ ...recordForm, recordName: exactMatch.name });
                        } else {
                          setRecordForm({ ...recordForm, recordName: '' });
                        }
                      }}
                      onFocus={() => setShowRecordDropdown(true)}
                      required={recordForm.type === 'RECORD'}
                    />
                    {showRecordDropdown && (
                      <ul className="rr-autocomplete-dropdown">
                        {(() => {
                          const sortedTypes = [...recordTypes].sort((a, b) => a.name.localeCompare(b.name));
                          const filtered = sortedTypes.filter(t =>
                            t.name.toLowerCase().includes(recordNameSearch.toLowerCase())
                          );
                          if (filtered.length === 0) {
                            return <li className="rr-autocomplete-no-match">No matching registers found</li>;
                          }
                          return filtered.map(t => (
                            <li
                              key={t.id}
                              onClick={() => {
                                setRecordForm({ ...recordForm, recordName: t.name });
                                setRecordNameSearch(t.name);
                                setShowRecordDropdown(false);
                              }}
                              className={recordForm.recordName === t.name ? 'selected' : ''}
                            >
                              {t.name}
                            </li>
                          ));
                        })()}
                      </ul>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rr-form-group">
                  <label>Letter Number *</label>
                  <input
                    type="text"
                    placeholder="e.g., 40,48,62 (Comma separated bulk entry allowed)"
                    value={recordForm.letterNumber}
                    onChange={(e) => setRecordForm({ ...recordForm, letterNumber: e.target.value })}
                    required={recordForm.type === 'LETTER'}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Split multiple letter entries into rows automatically (Max: 50 letters).</span>
                </div>
              )}

              <div className="rr-form-group">
                <label>Maintained By (Staff Name)</label>
                <input
                  type="text"
                  placeholder="e.g., Mr. Rajaji"
                  value={recordForm.recordMaintainedBy}
                  onChange={(e) => setRecordForm({ ...recordForm, recordMaintainedBy: e.target.value })}
                />
              </div>

              <div className="rr-form-group">
                <label>Designation</label>
                <input
                  type="text"
                  placeholder="e.g., MRT"
                  value={recordForm.designation}
                  onChange={(e) => setRecordForm({ ...recordForm, designation: e.target.value })}
                />
              </div>

              {recordForm.type === 'RECORD' && (
                <>
                  <div className="rr-form-group">
                    <label>Record Start Date *</label>
                    <input
                      type="date"
                      value={recordForm.startDate}
                      onChange={(e) => setRecordForm({ ...recordForm, startDate: e.target.value })}
                      required={recordForm.type === 'RECORD'}
                    />
                  </div>
                  <div className="rr-form-group">
                    <label>Record End Date *</label>
                    <input
                      type="date"
                      value={recordForm.endDate}
                      onChange={(e) => setRecordForm({ ...recordForm, endDate: e.target.value })}
                      required={recordForm.type === 'RECORD'}
                    />
                  </div>
                </>
              )}

              <div className="rr-form-group">
                <label>Received Date in Record Room *</label>
                <input
                  type="date"
                  value={recordForm.receivedDate}
                  onChange={(e) => setRecordForm({ ...recordForm, receivedDate: e.target.value })}
                  required
                />
              </div>

              <div className="rr-form-group">
                <label>Retention Category *</label>
                <select value={recordForm.retentionCategory} onChange={(e) => setRecordForm({ ...recordForm, retentionCategory: e.target.value })} required>
                  <option value="1 Year">1 Year Disposal</option>
                  <option value="3 Years">3 Years Disposal</option>
                  <option value="10 Years">10 Years Disposal</option>
                  <option value="Permanent Preservation">Permanent Preservation</option>
                </select>
              </div>

              <div className="rr-form-group">
                <label>Proceedings Number (Optional)</label>
                <input
                  type="text"
                  placeholder="Enter Proceedings No..."
                  value={recordForm.proceedingsNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, proceedingsNumber: e.target.value })}
                />
              </div>

              <div className="rr-form-group">
                <label>Disposal Order Number (Optional)</label>
                <input
                  type="text"
                  placeholder="Enter Disposal Order No..."
                  value={recordForm.disposalOrderNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, disposalOrderNumber: e.target.value })}
                />
              </div>

              <div className="rr-form-group">
                <label>Disposal Office (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g., GH Virudhachalam"
                  value={recordForm.disposalOffice}
                  onChange={(e) => setRecordForm({ ...recordForm, disposalOffice: e.target.value })}
                />
              </div>

              {/* STORAGE LOCATIONS */}
              <div className="rr-form-group full-width" style={{ borderTop: '1px solid #334155', paddingTop: '1.5rem', marginTop: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 'bold' }}>Storage Location Management</h3>
                  {locationSuggestions && (
                    <button type="button" className="rr-btn rr-btn-secondary" style={{ padding: '4px 10px', fontSize: '0.8rem' }} onClick={applySuggestedLocation}>
                      Suggest Last Location
                    </button>
                  )}
                </div>
              </div>

              <div className="rr-form-group">
                <label>Almirah Number *</label>
                <input
                  type="text"
                  placeholder="e.g., A-05"
                  value={recordForm.almirahNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, almirahNumber: e.target.value.toUpperCase() })}
                  required
                />
              </div>

              <div className="rr-form-group">
                <label>Box Number *</label>
                <input
                  type="text"
                  placeholder="e.g., B-12"
                  value={recordForm.boxNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, boxNumber: e.target.value.toUpperCase() })}
                  required
                />
              </div>

              <div className="rr-form-group">
                <label>Rack Number</label>
                <input
                  type="text"
                  placeholder="e.g., R3"
                  value={recordForm.rackNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, rackNumber: e.target.value })}
                />
              </div>

              <div className="rr-form-group">
                <label>Shelf Number</label>
                <input
                  type="text"
                  placeholder="e.g., S2"
                  value={recordForm.shelfNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, shelfNumber: e.target.value })}
                />
              </div>

              <div className="rr-form-group">
                <label>Bundle Number</label>
                <input
                  type="text"
                  placeholder="e.g., BD-7"
                  value={recordForm.bundleNumber}
                  onChange={(e) => setRecordForm({ ...recordForm, bundleNumber: e.target.value })}
                />
              </div>

              <div className="rr-form-group full-width">
                <label>Remarks</label>
                <textarea
                  rows="3"
                  placeholder="Any additional notes..."
                  value={recordForm.remarks}
                  onChange={(e) => setRecordForm({ ...recordForm, remarks: e.target.value })}
                ></textarea>
              </div>

              <div className="rr-btn-container">
                <button type="submit" className="rr-btn rr-btn-primary">Save Entry</button>
              </div>
            </form>
          </div>
        )}

        {/* 3. SEARCH & LIST REGISTER */}
        {activeTab === 'SEARCH' && (
          <>
            <div className="rr-filter-bar">
              <div style={{ display: 'flex', gap: '0.5rem', flexGrow: 1, minWidth: '240px' }}>
                <Search size={20} style={{ color: '#94a3b8', alignSelf: 'center' }} />
                <input
                  type="text"
                  placeholder="Search by Sl.No, Register name, Letter No, Proceedings, Disposal..."
                  style={{ background: 'transparent', border: 'none', color: 'white', width: '100%', outline: 'none' }}
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                />
              </div>
              <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
                <option value="">All Departments</option>
                {departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                <option value="">All Types</option>
                <option value="RECORD">Records</option>
                <option value="LETTER">Letters</option>
              </select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="ISSUED">TEMPORARILY ISSUED</option>
                <option value="OVERDUE">OVERDUE FOR RETURN</option>
                <option value="PERMANENT">PERMANENT PRESERVATION</option>
                <option value="ISSUED_ALL">வழங்கப்பட்ட பதிவேடுகள் / Issued Records</option>
                <option value="STOCK_ALL">இருப்பில் உள்ளவை / In-Stock Records</option>
              </select>
            </div>

            <div className="rr-panel" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3>Record Room Register List ({filteredEntries().length} items)</h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="rr-btn rr-btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={handleExportExcel}>
                    <FileSpreadsheet size={16} /> Excel
                  </button>
                  <button className="rr-btn rr-btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={handleExportPDF}>
                    <FileDown size={16} /> PDF
                  </button>
                </div>
              </div>

              <div className="rr-table-container">
                <table className="rr-table">
                  <thead>
                    <tr>
                      <th>Serial No</th>
                      <th>Type</th>
                      <th>Record / Letter details</th>
                      <th>Department</th>
                      <th>Storage Location</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries().length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8' }}>No records match the current filters.</td></tr>
                    ) : (
                      filteredEntries().map(e => (
                        <tr key={e.id}>
                          <td style={{ fontWeight: 'bold' }}>{e.id}</td>
                          <td>{e.type}</td>
                          <td>
                            {e.type === 'LETTER' ? (
                              <div><strong>Letter No:</strong> {e.letterNumber}</div>
                            ) : (
                              <div><strong>{e.recordName}</strong><br /><span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{e.startDate} to {e.endDate}</span></div>
                            )}
                          </td>
                          <td>{e.department}</td>
                          <td>Alm: {e.almirahNumber || '—'} / Box: {e.boxNumber || '—'}</td>
                          <td>
                            <span className={`status-badge status-${e.status.toLowerCase()}`}>
                              {e.status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              {e.status === 'AVAILABLE' && (
                                <button className="rr-btn rr-btn-primary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => { setSelectedRecordForIssue(e); setIssueForm(prev => ({ ...prev, expectedReturnDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0] })); }}>
                                  Issue
                                </button>
                              )}
                              {(e.status === 'ISSUED' || e.status === 'OVERDUE') && (
                                <button className="rr-btn rr-btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem', backgroundColor: '#eab308' }} onClick={() => setSelectedRecordForReceive(e)}>
                                  Receive Back
                                </button>
                              )}
                              <button className="rr-btn rr-btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => openHistory(e.id)}>History</button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* 4. REPORTS PANEL */}
        {activeTab === 'REPORTS' && (
          <div className="rr-panel">
            <h2>Record Room Reports Panel</h2>
            <div className="rr-stats-grid" style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
              <div className="rr-stat-card" style={{ cursor: 'pointer' }} onClick={() => { setFilterStatus('OVERDUE'); setFilterType(''); setFilterDept(''); setActiveTab('SEARCH'); }}>
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{entries.filter(e => e.status === 'OVERDUE').length}</div>
                  <div className="rr-stat-label">Overdue Records (Currently Out)</div>
                </div>
              </div>

              <div className="rr-stat-card" style={{ cursor: 'pointer' }} onClick={() => { setFilterStatus('PERMANENT'); setFilterType(''); setFilterDept(''); setActiveTab('SEARCH'); }}>
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' }}>
                  <Archive size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{entries.filter(e => e.status === 'PERMANENT').length}</div>
                  <div className="rr-stat-label">Permanent Preservation Records</div>
                </div>
              </div>

              <div className="rr-stat-card" style={{ cursor: 'pointer' }} onClick={() => { setFilterStatus('AVAILABLE'); setFilterType(''); setFilterDept(''); setActiveTab('SEARCH'); }}>
                <div className="rr-stat-icon-wrapper" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
                  <CheckCircle size={24} />
                </div>
                <div>
                  <div className="rr-stat-value">{entries.filter(e => e.status === 'AVAILABLE').length}</div>
                  <div className="rr-stat-label">Available Records in Storage</div>
                </div>
              </div>
            </div>

            <h3 style={{ marginBottom: '1rem' }}>Generate Customs Reports</h3>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <button className="rr-btn rr-btn-primary" onClick={() => { setFilterStatus(''); setFilterType('RECORD'); setFilterDept(''); setActiveTab('SEARCH'); }}>
                Generate Registers Inventory Report
              </button>
              <button className="rr-btn rr-btn-primary" onClick={() => { setFilterStatus(''); setFilterType('LETTER'); setFilterDept(''); setActiveTab('SEARCH'); }}>
                Generate Letters Inventory Report
              </button>
              <button className="rr-btn rr-btn-primary" style={{ backgroundColor: '#be185d' }} onClick={() => { setFilterStatus('ISSUED_ALL'); setFilterType(''); setFilterDept(''); setActiveTab('SEARCH'); }}>
                வழங்கப்பட்ட பதிவேடுகள் / Issued Records Report
              </button>
              <button className="rr-btn rr-btn-primary" style={{ backgroundColor: '#0f766e' }} onClick={() => { setFilterStatus('STOCK_ALL'); setFilterType(''); setFilterDept(''); setActiveTab('SEARCH'); }}>
                இருப்பில் உள்ள பதிவேடுகள் / In-Stock Records Report
              </button>
              <button className="rr-btn rr-btn-secondary" style={{ backgroundColor: '#dc2626' }} onClick={() => {
                setEntries(entries.filter(e => {
                  if (!e.destructionDueDate) return false;
                  return new Date(e.destructionDueDate) <= new Date();
                }));
                setFilterStatus('');
                setFilterType('');
                setFilterDept('');
                setActiveTab('SEARCH');
              }}>
                Disposal List (Due for Destruction)
              </button>
            </div>
          </div>
        )}

        {/* 5. MASTER DATA MANAGEMENT */}
        {activeTab === 'MASTERS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* Record Types */}
            <div className="rr-panel">
              <h3>Register Masters List (60 categories)</h3>
              <form onSubmit={handleAddRecordType} style={{ display: 'flex', gap: '1rem', margin: '1rem 0' }}>
                <input
                  type="text"
                  placeholder="Enter new Register Type name..."
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  style={{ flexGrow: 1, backgroundColor: '#0f172a', border: '1px solid #334155', color: 'white', padding: '0.5rem 1rem', borderRadius: '6px' }}
                />
                <button type="submit" className="rr-btn rr-btn-primary">Add category</button>
              </form>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto', padding: '0.5rem', backgroundColor: '#0f172a', borderRadius: '6px' }}>
                {recordTypes.map(t => (
                  <span key={t.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#334155', padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem' }}>
                    {t.name}
                    <Trash2 size={12} style={{ color: '#ef4444', cursor: 'pointer' }} onClick={() => handleDeleteRecordType(t.id)} />
                  </span>
                ))}
              </div>
            </div>

            {/* Departments */}
            <div className="rr-panel">
              <h3>Departments Setup</h3>
              <form onSubmit={handleAddDept} style={{ display: 'flex', gap: '1rem', margin: '1rem 0' }}>
                <input
                  type="text"
                  placeholder="Enter Department Name..."
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  style={{ flexGrow: 1, backgroundColor: '#0f172a', border: '1px solid #334155', color: 'white', padding: '0.5rem 1rem', borderRadius: '6px' }}
                />
                <button type="submit" className="rr-btn rr-btn-primary">Add department</button>
              </form>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {departments.map(d => (
                  <span key={d.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#334155', padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem' }}>
                    {d.name}
                    <Trash2 size={12} style={{ color: '#ef4444', cursor: 'pointer' }} onClick={() => handleDeleteDept(d.id)} />
                  </span>
                ))}
              </div>
            </div>

            {/* Receivers Master */}
            <div className="rr-panel">
              <h3>Receiver Address Book</h3>
              <form onSubmit={handleAddReceiver} className="rr-form" style={{ margin: '1.5rem 0' }}>
                <div className="rr-form-group">
                  <label>Receiver Name *</label>
                  <input type="text" value={newReceiver.name} onChange={(e) => setNewReceiver({ ...newReceiver, name: e.target.value })} required />
                </div>
                <div className="rr-form-group">
                  <label>Designation</label>
                  <input type="text" value={newReceiver.designation} onChange={(e) => setNewReceiver({ ...newReceiver, designation: e.target.value })} />
                </div>
                <div className="rr-form-group">
                  <label>Office Name</label>
                  <input type="text" value={newReceiver.office} onChange={(e) => setNewReceiver({ ...newReceiver, office: e.target.value })} />
                </div>
                <div className="rr-form-group">
                  <label>Mobile Number *</label>
                  <input type="text" value={newReceiver.mobileNumber} onChange={(e) => setNewReceiver({ ...newReceiver, mobileNumber: e.target.value })} required />
                </div>
                <div className="rr-form-group full-width">
                  <label>Office Address</label>
                  <input type="text" value={newReceiver.officeAddress} onChange={(e) => setNewReceiver({ ...newReceiver, officeAddress: e.target.value })} />
                </div>
                <div className="rr-btn-container">
                  <button type="submit" className="rr-btn rr-btn-primary">Save Receiver</button>
                </div>
              </form>

              <div className="rr-table-container" style={{ marginTop: '1.5rem' }}>
                <table className="rr-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Designation / Office</th>
                      <th>Mobile</th>
                      <th>Address</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivers.map(r => (
                      <tr key={r.id}>
                        <td><strong>{r.name}</strong></td>
                        <td>{r.designation} {r.office ? `@ ${r.office}` : ''}</td>
                        <td>{r.mobileNumber}</td>
                        <td>{r.officeAddress || '—'}</td>
                        <td>
                          <Trash2 size={16} style={{ color: '#ef4444', cursor: 'pointer' }} onClick={() => handleDeleteReceiver(r.id)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. AUDIT TRAIL LOG PANEL */}
        {activeTab === 'AUDIT_TRAIL' && (
          <div className="rr-panel">
            <h2>System Audit Trails & Logs</h2>
            <div className="rr-table-container" style={{ marginTop: '1.5rem' }}>
              <table className="rr-table">
                <thead>
                  <tr>
                    <th>Log ID</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Timestamp</th>
                    <th>Log Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditTrails.map(log => (
                    <tr key={log.id}>
                      <td style={{ fontWeight: 'bold' }}>{log.id}</td>
                      <td>{log.username}</td>
                      <td>
                        <span style={{
                          fontWeight: 'bold', fontSize: '0.8rem', padding: '2px 6px', borderRadius: '4px',
                          backgroundColor: log.action === 'CREATE' ? 'rgba(16, 185, 129, 0.15)' :
                                           log.action === 'ISSUE' ? 'rgba(239, 68, 68, 0.15)' :
                                           log.action === 'RECEIVE' ? 'rgba(234, 179, 8, 0.15)' : 'rgba(71, 85, 105, 0.15)',
                          color: log.action === 'CREATE' ? '#10b981' :
                                 log.action === 'ISSUE' ? '#ef4444' :
                                 log.action === 'RECEIVE' ? '#eab308' : '#94a3b8'
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td>{new Date(log.timestamp).toLocaleString()}</td>
                      <td>{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. DATA BACKUP & RESTORE PANEL */}
        {activeTab === 'BACKUP' && (
          <div className="rr-panel">
            <h2>Backup &amp; Restore Operations</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginTop: '2rem' }}>
              
              {/* Backup */}
              <div style={{ border: '1px solid #334155', borderRadius: '8px', padding: '1.5rem', backgroundColor: '#0f172a' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                  <Database size={20} style={{ color: '#0284c7' }} /> Database Backup
                </h3>
                <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                  Download a complete backup of all registers, letters, location management, receiver lists, audit trails, and configuration tables as a JSON file.
                </p>
                <button className="rr-btn rr-btn-primary" onClick={handleDownloadBackup}>
                  Download JSON Backup
                </button>
              </div>

              {/* Restore */}
              <div style={{ border: '1px solid #334155', borderRadius: '8px', padding: '1.5rem', backgroundColor: '#0f172a' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                  <RefreshCw size={20} style={{ color: '#eab308' }} /> Database Restore
                </h3>
                <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                  Upload a previously exported JSON backup file to restore the record room database tables. Warning: This will overwrite current entries.
                </p>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleUploadRestore}
                  style={{ display: 'none' }}
                  id="restore-file-input"
                />
                <label htmlFor="restore-file-input" className="rr-btn rr-btn-secondary" style={{ display: 'inline-flex', cursor: 'pointer' }}>
                  Choose Backup JSON File &amp; Restore
                </label>
              </div>

            </div>
          </div>
        )}
      </div>

      {/* --- MODAL DIALOGS --- */}

      {/* A. ISSUE RECORD MODAL */}
      {selectedRecordForIssue && (
        <div className="rr-modal-overlay">
          <div className="rr-modal-content">
            <h3>Issue Record / Letter (வெளியே வழங்குதல்)</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
              Record ID: <strong>{selectedRecordForIssue.id}</strong> | Name: <strong>{selectedRecordForIssue.type === 'LETTER' ? selectedRecordForIssue.letterNumber : selectedRecordForIssue.recordName}</strong>
            </p>
            
            <form onSubmit={handleIssueRecordSubmit} className="rr-form" style={{ marginTop: '1rem' }}>
              <div className="rr-form-group">
                <label>Receiver Name *</label>
                <select
                  value={issueForm.receiverId}
                  onChange={(e) => {
                    const rec = receivers.find(r => r.id === Number(e.target.value));
                    if (rec) {
                      setIssueForm({
                        ...issueForm,
                        receiverId: e.target.value,
                        receiverName: rec.name,
                        receiverDesignation: rec.designation || '',
                        receiverOffice: rec.office || '',
                        receiverAddress: rec.officeAddress || '',
                        receiverPhone: rec.mobileNumber
                      });
                    }
                  }}
                  required
                >
                  <option value="">Select registered receiver</option>
                  {receivers.map(r => <option key={r.id} value={r.id}>{r.name} ({r.designation} - {r.office})</option>)}
                </select>
              </div>

              <div className="rr-form-group">
                <label>Mobile Number (Auto-filled) *</label>
                <input type="text" value={issueForm.receiverPhone} readOnly required />
              </div>

              <div className="rr-form-group">
                <label>Expected Return Date *</label>
                <input
                  type="date"
                  value={issueForm.expectedReturnDate}
                  min={new Date().toISOString().split('T')[0]}
                  max={new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]}
                  onChange={(e) => setIssueForm({ ...issueForm, expectedReturnDate: e.target.value })}
                  required
                />
              </div>

              <div className="rr-form-group">
                <label>Purpose / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g., Annual Audit verification"
                  value={issueForm.remarks}
                  onChange={(e) => setIssueForm({ ...issueForm, remarks: e.target.value, purpose: e.target.value })}
                />
              </div>

              <div className="rr-btn-container">
                <button type="submit" className="rr-btn rr-btn-primary">Confirm Issue</button>
                <button type="button" className="rr-btn rr-btn-secondary" onClick={() => setSelectedRecordForIssue(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* B. RECEIVE RECORD MODAL */}
      {selectedRecordForReceive && (
        <div className="rr-modal-overlay">
          <div className="rr-modal-content">
            <h3>Receive Back Record / Letter (திரும்ப பெறுதல்)</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
              Record ID: <strong>{selectedRecordForReceive.id}</strong> | Name: <strong>{selectedRecordForReceive.type === 'LETTER' ? selectedRecordForReceive.letterNumber : selectedRecordForReceive.recordName}</strong>
            </p>

            <form onSubmit={handleReceiveRecordSubmit} className="rr-form" style={{ marginTop: '1rem' }}>
              <div className="rr-form-group">
                <label>Receive Date *</label>
                <input
                  type="date"
                  value={receiveForm.receiveDate}
                  onChange={(e) => setReceiveForm({ ...receiveForm, receiveDate: e.target.value })}
                  required
                />
              </div>

              <div className="rr-form-group">
                <label>Received By (Staff Name) *</label>
                <input
                  type="text"
                  value={receiveForm.receivedBy}
                  onChange={(e) => setReceiveForm({ ...receiveForm, receivedBy: e.target.value })}
                  placeholder="e.g., Mr. Rajaji"
                  required
                />
              </div>

              <div className="rr-form-group full-width">
                <label>Remarks</label>
                <input
                  type="text"
                  value={receiveForm.remarks}
                  onChange={(e) => setReceiveForm({ ...receiveForm, remarks: e.target.value })}
                  placeholder="Condition notes, etc..."
                />
              </div>

              <div className="rr-btn-container">
                <button type="submit" className="rr-btn rr-btn-primary">Confirm Return</button>
                <button type="button" className="rr-btn rr-btn-secondary" onClick={() => setSelectedRecordForReceive(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* C. HISTORY LOG MODAL */}
      {historyRecordId && (
        <div className="rr-modal-overlay">
          <div className="rr-modal-content" style={{ maxWidth: '750px' }}>
            <h3>Record Movement History Log - Sl.No {historyRecordId}</h3>
            
            <div className="rr-table-container" style={{ marginTop: '1rem', maxHeight: '300px', overflowY: 'auto' }}>
              <table className="rr-table">
                <thead>
                  <tr>
                    <th>Issue Date</th>
                    <th>Receiver</th>
                    <th>Receiver Phone</th>
                    <th>Return Date</th>
                    <th>Received By</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {issueHistory.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', color: '#94a3b8' }}>No movement history found for this record.</td></tr>
                  ) : (
                    issueHistory.map(h => (
                      <tr key={h.id}>
                        <td>{h.issueDate}</td>
                        <td>{h.receiverName} ({h.receiverDesignation})</td>
                        <td>{h.receiverPhone}</td>
                        <td>{h.receiveDate || '—'}</td>
                        <td>{h.receivedBy || '—'}</td>
                        <td>
                          <span className={`status-badge status-${h.status === 'ISSUED' ? 'issued' : 'available'}`}>
                            {h.status === 'ISSUED' ? 'OUT' : 'RETURNED'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <button className="rr-btn rr-btn-secondary" style={{ alignSelf: 'flex-end' }} onClick={() => setHistoryRecordId(null)}>Close</button>
          </div>
        </div>
      )}

    </div>
  );
};

export default RecordRoomDashboard;
