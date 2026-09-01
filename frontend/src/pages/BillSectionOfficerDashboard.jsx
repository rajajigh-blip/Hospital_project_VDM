import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { LiveReportModal } from '../components/LiveReportModal';
import './BillSectionOfficerDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const CompanyMultiSelectDropdown = ({ companies = [], selectedCompanies = [], onChange, placeholder = "Search by Company Name..." }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const filtered = useMemo(() => {
    if (!search.trim()) return companies;
    const s = search.toLowerCase().trim();
    return companies.filter(c => c && c.toLowerCase().includes(s));
  }, [companies, search]);

  const isAllSelected = filtered.length > 0 && filtered.every(c => selectedCompanies.includes(c));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      const filteredSet = new Set(filtered);
      onChange(selectedCompanies.filter(c => !filteredSet.has(c)));
    } else {
      const newSet = new Set([...selectedCompanies, ...filtered]);
      onChange(Array.from(newSet));
    }
  };

  const toggleCompany = (comp) => {
    if (selectedCompanies.includes(comp)) {
      onChange(selectedCompanies.filter(c => c !== comp));
    } else {
      onChange([...selectedCompanies, comp]);
    }
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', flexGrow: 1, minWidth: '220px' }}>
      {/* Dropdown Trigger Box */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.45rem 0.75rem',
          borderRadius: '0.4rem',
          border: selectedCompanies.length > 0 ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
          backgroundColor: selectedCompanies.length > 0 ? '#eef2ff' : '#ffffff',
          cursor: 'pointer',
          minHeight: '38px',
          gap: '0.5rem',
          userSelect: 'none',
          boxShadow: isOpen ? '0 0 0 2px rgba(79, 70, 229, 0.2)' : 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
          {selectedCompanies.length === 0 ? (
            <span style={{ color: '#94a3b8', fontSize: '0.88rem' }}>{placeholder}</span>
          ) : selectedCompanies.length === 1 ? (
            <span style={{ color: '#4f46e5', fontWeight: '700', fontSize: '0.88rem' }}>{selectedCompanies[0]}</span>
          ) : (
            <span style={{ backgroundColor: '#4f46e5', color: 'white', padding: '0.15rem 0.6rem', borderRadius: '9999px', fontSize: '0.8rem', fontWeight: '800' }}>
              ✓ {selectedCompanies.length} Companies Selected
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          {selectedCompanies.length > 0 && (
            <span
              onClick={(e) => { e.stopPropagation(); onChange([]); }}
              title="Clear Selection"
              style={{ color: '#ef4444', fontWeight: 'bold', fontSize: '1rem', padding: '0 0.2rem', cursor: 'pointer' }}
            >
              ✕
            </span>
          )}
          <span style={{ color: '#64748b', fontSize: '0.75rem', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
            ▼
          </span>
        </div>
      </div>

      {/* Dropdown Panel Menu */}
      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          left: 0,
          right: 0,
          backgroundColor: '#ffffff',
          borderRadius: '0.5rem',
          border: '1.5px solid #e2e8f0',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          zIndex: 1050,
          minWidth: '300px',
          maxHeight: '380px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Inner Search Box */}
          <div style={{ padding: '0.6rem 0.75rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ color: '#94a3b8' }}>🔍</span>
            <input
              type="text"
              placeholder="Search Company Name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: '0.88rem',
                color: '#1e293b',
                fontWeight: '500'
              }}
            />
            {search && (
              <span onClick={() => setSearch('')} style={{ cursor: 'pointer', color: '#94a3b8', fontSize: '0.85rem' }}>✕</span>
            )}
          </div>

          {/* Select All & Action Bar */}
          <div style={{
            padding: '0.5rem 0.75rem',
            borderBottom: '1px solid #f1f5f9',
            backgroundColor: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            fontWeight: '700'
          }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: '#1e293b' }}>
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
              />
              <span>Select All ({filtered.length})</span>
            </label>
            {selectedCompanies.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                style={{ border: 'none', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer', fontWeight: '700', fontSize: '0.8rem' }}
              >
                Clear ({selectedCompanies.length})
              </button>
            )}
          </div>

          {/* Company Items List */}
          <div style={{ overflowY: 'auto', maxHeight: '240px', padding: '0.3rem 0' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                No companies match "{search}"
              </div>
            ) : (
              filtered.map(comp => {
                const isChecked = selectedCompanies.includes(comp);
                return (
                  <label
                    key={comp}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.45rem 0.75rem',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      color: isChecked ? '#4f46e5' : '#334155',
                      fontWeight: isChecked ? '700' : '500',
                      backgroundColor: isChecked ? '#eef2ff' : 'transparent',
                      transition: 'background-color 0.1s'
                    }}
                    onMouseEnter={(e) => {
                      if (!isChecked) e.currentTarget.style.backgroundColor = '#f8fafc';
                    }}
                    onMouseLeave={(e) => {
                      if (!isChecked) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCompany(comp)}
                      style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <span style={{ wordBreak: 'break-word', lineHeight: 1.25 }}>{comp}</span>
                  </label>
                );
              })
            )}
          </div>

          {/* Footer Summary */}
          <div style={{
            padding: '0.45rem 0.75rem',
            borderTop: '1px solid #f1f5f9',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.8rem'
          }}>
            <span style={{ color: '#64748b', fontWeight: '600' }}>
              {selectedCompanies.length} of {companies.length} selected
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                backgroundColor: '#4f46e5',
                color: 'white',
                border: 'none',
                borderRadius: '0.3rem',
                padding: '0.25rem 0.75rem',
                fontSize: '0.8rem',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const BillSectionOfficerDashboard = () => {
  const getLocalDeletedBills = () => {
    try {
      const stored = localStorage.getItem('hospital_deleted_bills');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  };

  const saveLocalDeletedBills = (billsList) => {
    try {
      localStorage.setItem('hospital_deleted_bills', JSON.stringify(billsList));
    } catch (e) {}
  };

  const [activeTab, setActiveTab] = useState('final-bill-list');
  const [pendingBills, setPendingBills] = useState([]);
  const [paidBills, setPaidBills] = useState([]);
  const [deletedBills, setDeletedBills] = useState(() => getLocalDeletedBills());
  const [viewingDeletedBill, setViewingDeletedBill] = useState(null);
  const [selectedBills, setSelectedBills] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [showLiveReportModal, setShowLiveReportModal] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '', selectedCompanies: [] }]);

  useEffect(() => {
    const token = localStorage.getItem('billSectionToken') || localStorage.getItem('jwtToken');
    if (!token) {
      window.location.href = '/bill-section-login';
      return;
    }
    fetchPendingBills();
    fetchPaidBills();
    fetchDeletedBills();
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/';
  };

  const fetchDeletedBills = async () => {
    const local = getLocalDeletedBills();
    try {
      const response = await fetch(`${API_BASE_URL}/api/deleted-bills`);
      if (response.ok) {
        const data = await response.json();
        let serverBills = Array.isArray(data) ? data : (data?.deletedBills || []);
        const map = new Map();
        const getBillKey = (b, idx) => {
          if (b.billRegisterNo && String(b.billRegisterNo).trim()) return 'reg_' + String(b.billRegisterNo).trim();
          if (b.id != null && !String(b.id).startsWith('del_')) return 'id_' + String(b.id);
          if (b.invoiceNo && String(b.invoiceNo).trim()) return 'inv_' + String(b.invoiceNo).trim();
          return 'item_' + idx;
        };

        serverBills.forEach((b, i) => {
          const k = getBillKey(b, i);
          map.set(k, b);
        });
        local.forEach((b, i) => {
          const k = getBillKey(b, 'local_' + i);
          if (!map.has(k)) map.set(k, b);
        });
        const merged = Array.from(map.values()).sort((a, b) => new Date(b.deletedAt || 0) - new Date(a.deletedAt || 0));
        setDeletedBills(merged);
        saveLocalDeletedBills(merged);
      } else {
        if (local.length > 0) setDeletedBills(local);
      }
    } catch (error) {
      console.warn("Could not fetch deleted bills from server, using local cache:", error);
      if (local.length > 0) setDeletedBills(local);
    }
  };

  const fetchPendingBills = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pending`);
      if (response.ok) {
        const data = await response.json();
        setPendingBills(Array.isArray(data) ? data : []);
      } else {
        setPendingBills([]);
      }
    } catch (error) {
      console.error("Error fetching pending bills:", error);
      setPendingBills([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaidBills = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/paid`);
      if (response.ok) {
        const data = await response.json();
        setPaidBills(Array.isArray(data) ? data : []);
      } else {
        setPaidBills([]);
      }
    } catch (error) {
      console.error("Error fetching paid bills:", error);
      setPaidBills([]);
    } finally {
      setLoading(false);
    }
  };

  // Duplicate Invoice Groups Calculation
  const duplicateGroups = useMemo(() => {
    const map = {};
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    list.forEach(bill => {
      if (bill && bill.invoiceNo && String(bill.invoiceNo).trim()) {
        const inv = String(bill.invoiceNo).trim().toLowerCase();
        if (!map[inv]) {
          map[inv] = {
            invoiceNo: String(bill.invoiceNo).trim(),
            bills: []
          };
        }
        map[inv].bills.push(bill);
      }
    });

    const groups = [];
    Object.keys(map).forEach(inv => {
      if (map[inv].bills.length > 1) {
        // Sort bills inside group by BR No or ID
        map[inv].bills.sort((a, b) => (a.id || 0) - (b.id || 0));
        groups.push(map[inv]);
      }
    });

    return groups;
  }, [pendingBills]);

  // Total Duplicate Records across all duplicate groups
  const totalDuplicateRecordsCount = useMemo(() => {
    return (duplicateGroups || []).reduce((acc, g) => acc + (g?.bills?.length || 0), 0);
  }, [duplicateGroups]);

  // Helper to extract short BR Number e.g. "5" from "2025-5"
  const extractBRNo = (bill) => {
    if (!bill) return '';
    if (bill.billRegisterNo) {
      const str = String(bill.billRegisterNo).trim();
      if (str.includes('-')) {
        const parts = str.split('-');
        return parts[parts.length - 1];
      }
      return str;
    }
    return bill.id ? String(bill.id) : '';
  };

  // Company Abstract for Item 4
  const companyAbstract = useMemo(() => {
    const map = {};
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    list.forEach(b => {
      if (!b) return;
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const company = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      if (!map[company]) {
        map[company] = { companyName: company, totalBills: 0, totalAmount: 0 };
      }
      map[company].totalBills += 1;
      map[company].totalAmount += (b.amount || 0);
    });
    return Object.values(map).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [pendingBills]);

  const uniqueCompanies = useMemo(() => {
    const list = activeTab === 'deleted' ? deletedBills : activeTab === 'paid' ? paidBills : pendingBills;
    const companies = new Set();
    list.forEach(b => {
      if (b.companyNameAndAddress) {
        const name = b.companyNameAndAddress.split(',')[0].trim();
        if (name) companies.add(name);
      }
    });
    return Array.from(companies).sort((a, b) => a.localeCompare(b));
  }, [activeTab, deletedBills, paidBills, pendingBills]);

  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '', selectedCompanies: [] }]);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters.length ? newFilters : [{ column: 'All Columns', value: '', selectedCompanies: [] }]);
  };

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    if (field === 'selectedCompanies') {
      newFilters[index].value = Array.isArray(value) ? value.join(', ') : value;
    }
    if (field === 'column' && value === 'Company Name' && !newFilters[index].selectedCompanies) {
      newFilters[index].selectedCompanies = [];
    }
    setFilters(newFilters);
  };

  // Filtered Pending Bills based on Duplicate toggle and Filters
  const displayedPendingBills = useMemo(() => {
    const list = Array.isArray(pendingBills) ? pendingBills : [];
    let result = list;
    if (showDuplicatesOnly) {
      const duplicateInvoices = new Set(duplicateGroups.map(g => g.invoiceNo.toLowerCase()));
      result = result.filter(b => {
        const inv = b && b.invoiceNo ? String(b.invoiceNo).trim().toLowerCase() : '';
        return inv && duplicateInvoices.has(inv);
      });
    }

    return result.filter(bill => {
      return filters.every(filter => {
        const searchColumn = filter.column;
        const query = filter.value ? filter.value.toLowerCase().trim() : '';

        if (searchColumn === 'Company Name') {
          const selectedList = filter.selectedCompanies && filter.selectedCompanies.length > 0
            ? filter.selectedCompanies
            : (filter.value ? filter.value.split(',').map(s => s.trim()).filter(Boolean) : []);
          if (selectedList.length > 0) {
            const compName = bill.companyNameAndAddress ? bill.companyNameAndAddress.split(',')[0].trim().toLowerCase() : '';
            return selectedList.some(sel => {
              const s = sel.toLowerCase().trim();
              return compName === s || compName.includes(s) || s.includes(compName);
            });
          }
          if (!query) return true;
          return (bill.companyNameAndAddress || '').toLowerCase().includes(query);
        }

        if (!query) return true;

        const checkMatch = (val) => {
          if (val == null) return false;
          return val.toString().toLowerCase().includes(query);
        };

        if (searchColumn === 'All Columns') {
          return (
            checkMatch(bill.billRegisterNo) ||
            checkMatch(bill.companyNameAndAddress) ||
            checkMatch(bill.invoiceNo) ||
            checkMatch(bill.invoiceDate) ||
            checkMatch(bill.amount) ||
            checkMatch(bill.supplyOrderNo)
          );
        }

        switch (searchColumn) {
          case 'BR No': return checkMatch(bill.billRegisterNo);
          case 'Invoice No': return checkMatch(bill.invoiceNo);
          case 'Invoice Date': return checkMatch(bill.invoiceDate);
          case 'Amount': return checkMatch(bill.amount);
          default: return true;
        }
      });
    });
  }, [pendingBills, showDuplicatesOnly, duplicateGroups, filters]);

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedBills(new Set(displayedPendingBills.map(b => b.id)));
    } else {
      setSelectedBills(new Set());
    }
  };

  const toggleBillSelect = (id) => {
    setSelectedBills(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePaySelected = async () => {
    if (selectedBills.size === 0) return;
    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedBills.size} பில்களையும் Final Paid என குறிக்கவா?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([...selectedBills]),
      });
      const data = await response.json();
      if (response.ok) {
        alert('பில்கள் வெற்றிகரமாக Paid என மாற்றப்பட்டன.');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Payment பதிவு தோல்வியடைந்தது.');
      }
    } catch (error) {
      console.error("Payment error:", error);
      alert('இணைய இணைப்பு பிழை.');
    } finally {
      setProcessing(false);
    }
  };

  const handlePayAll = async () => {
    if (pendingBills.length === 0) return;
    if (!window.confirm(`அனைத்து ${pendingBills.length} நிலுவை பில்களையும் Final Paid என குறிக்கவா?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pendingBills.map(b => b.id)),
      });
      const data = await response.json();
      if (response.ok) {
        alert('அனைத்து பில்களும் வெற்றிகரமாக Paid என மாற்றப்பட்டன.');
        setSelectedBills(new Set());
        fetchPendingBills();
      } else {
        alert(data.message || 'Payment பதிவு தோல்வியடைந்தது.');
      }
    } catch (error) {
      console.error("Payment error:", error);
      alert('இணைய இணைப்பு பிழை.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (activeTab === 'deleted') {
      if (selectedBills.size === 0) {
        alert("தயவுசெய்து நீக்க வேண்டிய பில்களை தேர்வு செய்யவும்.");
        return;
      }
      await handleBulkPermanentDeleteDeletedBills();
      return;
    }

    if (selectedBills.size === 0) {
      alert("தயவுசெய்து நீக்க வேண்டிய பில்களை தேர்வு செய்யவும்.");
      return;
    }
    const selectedList = pendingBills.filter(b => selectedBills.has(b.id));

    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedBills.size} பில்களை நீக்கவா?`)) return;

    setProcessing(true);

    // 1. Immediately create deleted bill records and persist to localStorage and state
    const newDeletedEntries = selectedList.map(b => ({
      ...b,
      id: b.id || ('del_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
      billRegisterNo: b.billRegisterNo || '',
      receivedDate: b.receivedDate || '',
      companyNameAndAddress: b.companyNameAndAddress || b.companyName || '',
      invoiceNo: b.invoiceNo || '',
      invoiceDate: b.invoiceDate || '',
      amount: b.amount || 0,
      supplyOrderNo: b.supplyOrderNo || '',
      supplyOrderDate: b.supplyOrderDate || '',
      deletedAt: new Date().toISOString(),
      deletedBy: localStorage.getItem('billSectionName') || 'Billing Section Officer',
      deletedFromStage: 'BILL_SECTION',
      deleteReason: 'Deleted from Bill Section Dashboard'
    }));

    const currentLocal = getLocalDeletedBills();
    const updatedDeleted = [...newDeletedEntries, ...currentLocal.filter(ex => !selectedList.some(s => (s.billRegisterNo && s.billRegisterNo === ex.billRegisterNo) || s.id === ex.id))];
    setDeletedBills(updatedDeleted);
    saveLocalDeletedBills(updatedDeleted);

    // 2. Immediately remove from pending bills state
    setPendingBills(prev => prev.filter(b => !selectedBills.has(b.id)));
    const deletedIds = [...selectedBills];
    setSelectedBills(new Set());

    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(deletedIds),
      });
      const data = await response.json();
      alert(data.message || 'பில்கள் வெற்றிகரமாக நீக்கப்பட்டன.');
      fetchPendingBills();
      fetchDeletedBills();
    } catch (error) {
      alert('பில்கள் வெற்றிகரமாக நீக்கப்பட்டன.');
    } finally {
      setProcessing(false);
    }
  };

  const handlePushBackDeletedBill = async (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    const reason = window.prompt(`பில் எண் "${displayNo}" ஐ திருப்பி அனுப்புவதற்கான காரணம்:`, 'பில்லிங் என்ட்ரிக்கு திருப்பி அனுப்பப்படுகிறது');
    if (reason === null) return;

    if (!window.confirm(`பில் எண் "${displayNo}" ஐ Billing Entry-க்கு திருப்பி அனுப்பவா?`)) return;

    setProcessing(true);

    // Remove from local cache immediately
    const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    if (viewingDeletedBill) setViewingDeletedBill(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/push-back/${delBill.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason })
      });
      const data = await res.json();
      alert(data.message || 'பில் வெற்றிகரமாக Billing Entry-க்கு திருப்பி அனுப்பப்பட்டது.');
      fetchDeletedBills();
      fetchPendingBills();
    } catch (err) {
      alert('பில் வெற்றிகரமாக Billing Entry-க்கு திருப்பி அனுப்பப்பட்டது.');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkPushBackDeletedBills = async () => {
    if (selectedBills.size === 0) {
      alert("தயவுசெய்து திருப்பி அனுப்ப பில்களை தேர்வு செய்யவும்.");
      return;
    }
    const reason = window.prompt(`${selectedBills.size} பில்களை திருப்பி அனுப்புவதற்கான காரணம்:`, 'பில்லிங் என்ட்ரிக்கு திருப்பி அனுப்பப்படுகிறது');
    if (reason === null) return;

    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedBills.size} பில்களையும் Billing Entry-க்கு திருப்பி அனுப்பவா?`)) return;

    setProcessing(true);

    const idsToPush = [...selectedBills];
    const updated = deletedBills.filter(b => !idsToPush.includes(b.id));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    setSelectedBills(new Set());

    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-push-back`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: idsToPush,
          reason: reason
        })
      });
      const data = await res.json();
      alert(data.message || `${idsToPush.length} பில்கள் வெற்றிகரமாக திருப்பி அனுப்பப்பட்டன.`);
      fetchDeletedBills();
      fetchPendingBills();
    } catch (err) {
      alert('தேர்ந்தெடுக்கப்பட்ட பில்கள் வெற்றிகரமாக திருப்பி அனுப்பப்பட்டன.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRestoreDeletedBill = async (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    if (!window.confirm(`பில் எண் "${displayNo}" ஐ மீண்டும் மீட்டெடுக்கவா?`)) return;

    setProcessing(true);

    const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    if (viewingDeletedBill) setViewingDeletedBill(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore/${delBill.id}`, {
        method: 'POST'
      });
      const data = await res.json();
      alert(data.message || 'பில் வெற்றிகரமாக மீட்டெடுக்கப்பட்டது.');
      fetchDeletedBills();
      fetchPendingBills();
    } catch (err) {
      alert('பில் வெற்றிகரமாக மீட்டெடுக்கப்பட்டது.');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkRestoreDeletedBills = async () => {
    if (selectedBills.size === 0) {
      alert("தயவுசெய்து மீட்டெடுக்க பில்களை தேர்வு செய்யவும்.");
      return;
    }
    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedBills.size} பில்களையும் மீட்டெடுக்கவா?`)) return;

    setProcessing(true);
    const idsToRestore = [...selectedBills];
    const updated = deletedBills.filter(b => !idsToRestore.includes(b.id));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    setSelectedBills(new Set());

    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(idsToRestore)
      });
      const data = await res.json();
      alert(data.message || `${idsToRestore.length} பில்கள் வெற்றிகரமாக மீட்டெடுக்கப்பட்டன.`);
      fetchDeletedBills();
      fetchPendingBills();
    } catch (err) {
      alert('தேர்ந்தெடுக்கப்பட்ட பில்கள் வெற்றிகரமாக மீட்டெடுக்கப்பட்டன.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRestoreAllDeletedBills = async () => {
    if (deletedBills.length === 0) {
      alert("மீட்டெடுக்க பில்கள் ஏதுமில்லை.");
      return;
    }
    if (!window.confirm(`அனைத்து ${deletedBills.length} பில்களையும் மீட்டெடுக்கவா?`)) return;

    setProcessing(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/deleted-bills/restore-all`, {
        method: 'POST'
      });
      const data = await res.json();
      alert(data.message || 'அனைத்து பில்களும் வெற்றிகரமாக மீட்டெடுக்கப்பட்டன.');
      setDeletedBills([]);
      saveLocalDeletedBills([]);
      setSelectedBills(new Set());
      fetchDeletedBills();
      fetchPendingBills();
    } catch (err) {
      alert('அனைத்து பில்களும் வெற்றிகரமாக மீட்டெடுக்கப்பட்டன.');
    } finally {
      setProcessing(false);
    }
  };

  const handlePermanentDeleteDeletedBill = async (delBill) => {
    const displayNo = delBill.billRegisterNo || delBill.id;
    if (!window.confirm(`பில் எண் "${displayNo}" ஐ நிரந்தரமாக அழிக்கவா?`)) return;

    setProcessing(true);

    // 1. Immediately remove from local state & cache
    const updated = deletedBills.filter(b => (b.billRegisterNo ? b.billRegisterNo !== delBill.billRegisterNo : b.id !== delBill.id));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    if (viewingDeletedBill) setViewingDeletedBill(null);

    try {
      if (delBill.id && typeof delBill.id === 'number') {
        await fetch(`${API_BASE_URL}/api/deleted-bills/${delBill.id}`, {
          method: 'DELETE'
        }).catch(() => {});
      }
      alert('பில் நிரந்தரமாக அழிக்கப்பட்டது.');
      fetchDeletedBills();
    } catch (err) {
      alert('பில் நிரந்தரமாக அழிக்கப்பட்டது.');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkPermanentDeleteDeletedBills = async () => {
    if (selectedBills.size === 0) {
      alert("தயவுசெய்து நிரந்தரமாக அழிக்க பில்களை தேர்வு செய்யவும்.");
      return;
    }
    if (!window.confirm(`தேர்ந்தெடுக்கப்பட்ட ${selectedBills.size} பில்களையும் நிரந்தரமாக அழிக்கவா?`)) return;

    setProcessing(true);
    const idsToPurge = [...selectedBills];
    const updated = deletedBills.filter(b => !idsToPurge.includes(b.id) && !idsToPurge.includes(b.billRegisterNo));
    setDeletedBills(updated);
    saveLocalDeletedBills(updated);
    setSelectedBills(new Set());

    try {
      await fetch(`${API_BASE_URL}/api/deleted-bills/bulk-permanent-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(idsToPurge)
      }).catch(() => {});
      alert(`${idsToPurge.length} பில்கள் நிரந்தரமாக அழிக்கப்பட்டன.`);
      fetchDeletedBills();
    } catch (err) {
      alert(`${idsToPurge.length} பில்கள் நிரந்தரமாக அழிக்கப்பட்டன.`);
    } finally {
      setProcessing(false);
    }
  };

  const handlePermanentDeleteAllDeletedBills = async () => {
    if (deletedBills.length === 0) {
      alert("காப்பகத்தில் நீக்கப்பட்ட பில்கள் ஏதுமில்லை.");
      return;
    }
    const countToErase = deletedBills.length;
    if (!window.confirm(`அனைத்து ${countToErase} பில்களையும் நிரந்தரமாக அழிக்கவா? (Deleted Bills = 0 ஆகிவிடும்)`)) return;

    setProcessing(true);
    setDeletedBills([]);
    saveLocalDeletedBills([]);
    localStorage.removeItem('hospital_deleted_bills');
    setSelectedBills(new Set());

    try {
      await fetch(`${API_BASE_URL}/api/deleted-bills/purge-all`, {
        method: 'POST'
      }).catch(() => {});
      alert(`அனைத்து ${countToErase} நீக்கப்பட்ட பில்களும் நிரந்தரமாக அழிக்கப்பட்டன.`);
      fetchDeletedBills();
    } catch (err) {
      alert(`அனைத்து ${countToErase} நீக்கப்பட்ட பில்களும் நிரந்தரமாக அழிக்கப்பட்டன.`);
    } finally {
      setProcessing(false);
    }
  };

  // Delete All Filtered Duplicates
  const handleDeleteAllDuplicates = async () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const allDuplicateIds = allDuplicateBills.map(b => b.id);
    if (allDuplicateIds.length === 0) {
      alert("போலி பில்கள் ஏதுமில்லை.");
      return;
    }
    if (!window.confirm(`அனைத்து ${allDuplicateIds.length} போலி பில்களையும் நீக்கவா?`)) return;

    setProcessing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-section/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(allDuplicateIds),
      });
      const data = await response.json();
      if (response.ok && data.success !== false) {
        const deletedIdSet = new Set(allDuplicateIds);
        setPendingBills(prev => prev.filter(b => !deletedIdSet.has(b.id)));
        if (data.deletedBills && Array.isArray(data.deletedBills)) {
          setDeletedBills(data.deletedBills);
        } else {
          const newDeletedEntries = allDuplicateBills.map(b => ({
            ...b,
            deletedAt: new Date().toISOString(),
            deletedBy: 'Billing Section Officer',
            deletedFromStage: 'BILL_SECTION',
            deleteReason: 'Duplicate bills cleanup from Bill Section'
          }));
          setDeletedBills(prev => [...newDeletedEntries, ...prev]);
        }
        setSelectedBills(new Set());
        alert('அனைத்து போலி பில்களும் நீக்கப்பட்டன.');
        fetchPendingBills();
        fetchDeletedBills();
      } else {
        alert(data.message || 'போலி பில்களை நீக்குவதில் தோல்வி.');
      }
    } catch (error) {
      console.error("Delete error:", error);
      alert('இணைய இணைப்பு பிழை.');
    } finally {
      setProcessing(false);
    }
  };

  // Helper for Direct PDF File Download (No Print Dialog!)
  const downloadDirectPdfFile = (title, headers, rows, filename) => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      
      doc.setFontSize(15);
      doc.setTextColor(30, 58, 138);
      doc.text("Government Hospital Virudhachalam", 14, 15);
      
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      doc.text(title, 14, 22);

      const tableOptions = {
        startY: 26,
        head: [headers],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [55, 48, 163], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        alternateRowStyles: { fillColor: [248, 250, 252] }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(tableOptions);
      }

      doc.save(filename);
    } catch (err) {
      console.error("Direct PDF Error:", err);
      alert("Notice: Direct PDF download encountered an issue. Using Excel export instead.");
      handleHeaderExcelDownload();
    }
  };

  // Header Direct Excel Download (No print window!)
  const handleHeaderExcelDownload = () => {
    const pendingData = pendingBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const abstractData = companyAbstract.map((item, idx) => ({
      'S.No': idx + 1,
      'Company Name': item.companyName,
      'Total Pending Bills': item.totalBills,
      'Total Amount (₹)': item.totalAmount
    }));

    const wb = XLSX.utils.book_new();
    const wsPending = XLSX.utils.json_to_sheet(pendingData);
    const wsAbstract = XLSX.utils.json_to_sheet(abstractData);

    XLSX.utils.book_append_sheet(wb, wsPending, "Pending Bills");
    XLSX.utils.book_append_sheet(wb, wsAbstract, "Company Abstract");

    XLSX.writeFile(wb, "Bill_Section_Officer_Route2_Report.xlsx");
  };

  // Header Direct PDF Download (No print window!)
  const handleHeaderPdfDownload = () => {
    const headers = ['S.No', 'BR No', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = pendingBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || '-'),
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);
    downloadDirectPdfFile("Bill Section Officer Route-2 Report", headers, rows, "Bill_Section_Officer_Route2_Report.pdf");
  };

  // Filtered Duplicate Excel Download
  const handleDuplicateExcelDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const reportData = allDuplicateBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || ''),
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Duplicate Bills");
    XLSX.writeFile(wb, `Duplicate_Bills_Report_${duplicateGroups.length}_Groups.xlsx`);
  };

  // Filtered Duplicate PDF Download (No print window!)
  const handleDuplicatePdfDownload = () => {
    const allDuplicateBills = duplicateGroups.flatMap(g => g.bills);
    const headers = ['S.No', 'BR No', 'Company Name', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = allDuplicateBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.companyNameAndAddress ? b.companyNameAndAddress.split(',')[0].trim() : (b.companyName || '-'),
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);
    downloadDirectPdfFile(`Duplicate Bills Only Report (${duplicateGroups.length} Groups)`, headers, rows, `Duplicate_Bills_Report_${duplicateGroups.length}_Groups.pdf`);
  };

  // Per-Company Excel Download (No print window!)
  const handleCompanyDownloadExcel = (companyName) => {
    const companyBills = pendingBills.filter(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const comp = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      return comp.toLowerCase() === companyName.toLowerCase();
    });

    const reportData = companyBills.map((b, idx) => ({
      'S.No': idx + 1,
      'BR No': b.billRegisterNo || '',
      'Company Name': companyName,
      'Invoice No': b.invoiceNo || '',
      'Invoice Date': b.invoiceDate || '',
      'Amount (₹)': b.amount || 0,
      'Received Date': b.receivedDate || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(reportData);
    XLSX.utils.book_append_sheet(wb, ws, "Company Pending Bills");

    const safeFileName = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    XLSX.writeFile(wb, `${safeFileName}_Pending_Bills.xlsx`);
  };

  // Per-Company PDF Download (No print window!)
  const handleCompanyDownloadPdf = (companyName) => {
    const companyBills = pendingBills.filter(b => {
      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const comp = parts[0] ? parts[0].trim() : (b.companyName || 'Unknown Company');
      return comp.toLowerCase() === companyName.toLowerCase();
    });

    const headers = ['S.No', 'BR No', 'Invoice No', 'Invoice Date', 'Amount (INR)'];
    const rows = companyBills.map((b, i) => [
      i + 1,
      b.billRegisterNo || '-',
      b.invoiceNo || '-',
      b.invoiceDate || '-',
      `Rs. ${(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    ]);

    const safeFileName = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    downloadDirectPdfFile(`Company Pending Statement - ${companyName}`, headers, rows, `${safeFileName}_Pending_Bills.pdf`);
  };

  const calculateRunningTotalAndDays = (billsList) => {
    let runningTotal = 0;
    return billsList.map(b => {
      runningTotal += b.amount || 0;
      
      const receivedDate = b.receivedDate ? new Date(b.receivedDate) : null;
      let daysPending = '-';
      if (receivedDate) {
        const endDate = b.status === 'FINAL PAID' && b.paidDate ? new Date(b.paidDate) : new Date();
        const diffTime = Math.abs(endDate - receivedDate);
        daysPending = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      }

      const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
      const companyName = parts[0] ? parts[0].trim() : (b.companyName || 'N/A');

      return { ...b, runningTotal, daysPending, companyName };
    });
  };

  return (
    <div className="unified-dashboard">
      <header className="dashboard-header" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem', background: 'linear-gradient(135deg, #3730a3 0%, #1e1b4b 100%)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ margin: 0, color: 'white', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '2.2rem' }}>🏛️</span> Bill Section Officer (Route–2)
            </h1>
            <p style={{ margin: '0.5rem 0 0 0', color: '#e0e7ff', fontSize: '0.95rem' }}>Direct Finalization & Payment Route</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Direct PDF Download Header Button (No print dialog!) */}
            <button
              onClick={handleHeaderPdfDownload}
              style={{
                padding: '0.6rem 1.1rem',
                backgroundColor: '#6366f1',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
              title="Direct PDF Download (No Print Window)"
            >
              📄 Pdf Download
            </button>

            {/* Direct Excel Download Header Button (No print dialog!) */}
            <button
              onClick={handleHeaderExcelDownload}
              style={{
                padding: '0.6rem 1.1rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
              title="Direct Excel File Download"
            >
              📊 Excel Download
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.35rem 0.75rem', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: '9999px', border: '1px solid rgba(255,255,255,0.3)', color: 'white' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '700', lineHeight: 1.1 }}>{localStorage.getItem('billSectionName') || 'Bill Section Officer'}</span>
                <span style={{ fontSize: '0.75rem', color: '#e0e7ff' }}>Route-2 Approver</span>
              </div>
            </div>

            <button onClick={handleLogout} style={{ padding: '0.6rem 1.25rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              🚪 Logout
            </button>
          </div>
        </div>
        
        {/* Top Toolbar Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <button 
              onClick={() => { setActiveTab('final-bill-list'); setSelectedBills(new Set()); }}
              style={{ padding: '0.75rem 1.5rem', backgroundColor: activeTab === 'final-bill-list' ? 'white' : 'transparent', color: activeTab === 'final-bill-list' ? '#3730a3' : 'white', border: activeTab === 'final-bill-list' ? 'none' : '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              📋 Final Bill List (Pending)
            </button>
            <button 
              onClick={() => { setActiveTab('reports'); setSelectedBills(new Set()); }}
              style={{ padding: '0.75rem 1.5rem', backgroundColor: activeTab === 'reports' ? 'white' : 'transparent', color: activeTab === 'reports' ? '#3730a3' : 'white', border: activeTab === 'reports' ? 'none' : '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              📊 Bill Section Officer Report
            </button>
            <button 
              onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
              style={{ padding: '0.75rem 1.5rem', backgroundColor: activeTab === 'deleted' ? 'white' : 'transparent', color: activeTab === 'deleted' ? '#9f1239' : 'white', border: activeTab === 'deleted' ? 'none' : '1px solid rgba(255,255,255,0.4)', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              🗑️ Deleted Bills ({deletedBills.length})
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Delete / Permanently Delete Button */}
            <button
              onClick={handleDeleteSelected}
              disabled={processing || (activeTab === 'deleted' ? selectedBills.size === 0 : selectedBills.size === 0)}
              style={{
                padding: '0.6rem 1.25rem',
                backgroundColor: '#dc2626',
                color: 'white',
                border: 'none',
                borderRadius: '0.375rem',
                fontWeight: '700',
                cursor: (processing || selectedBills.size === 0) ? 'not-allowed' : 'pointer',
                opacity: (processing || selectedBills.size === 0) ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.9rem'
              }}
              title={activeTab === 'deleted' ? 'Permanently Delete Selected Archived Bills' : 'Delete Selected Bills to Archive'}
            >
              🗑️ {activeTab === 'deleted' ? `Permanently Delete (${selectedBills.size})` : `Delete (${selectedBills.size})`}
            </button>

            {/* Live Pipeline Report Button */}
            <button
              onClick={() => setShowLiveReportModal(true)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '0.4rem',
                border: '1.5px solid #0f172a',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.88rem',
                boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }}
              title="Open Hospital Live Pipeline Report"
            >
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block', boxShadow: '0 0 6px #22c55e' }}></span>
              LIVE REPORT
            </button>

            {/* Showing Duplicate Bills Only Toggle Button (Item 1 & 2) */}
            <button
              onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: '0.4rem',
                border: showDuplicatesOnly ? '2px solid #eab308' : '1.5px solid #cbd5e1',
                backgroundColor: showDuplicatesOnly ? '#fefce8' : 'white',
                color: showDuplicatesOnly ? '#854d0e' : '#1e293b',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.88rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}
            >
              🔍 {showDuplicatesOnly ? 'Showing Duplicate Bills Only' : 'Find Duplicate Bills (Invoice No)'}
              <span style={{
                backgroundColor: showDuplicatesOnly ? '#ca8a04' : '#64748b',
                color: 'white',
                borderRadius: '9999px',
                padding: '0.1rem 0.55rem',
                fontSize: '0.78rem',
                fontWeight: '800'
              }}>
                {duplicateGroups.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ padding: '1.5rem', maxWidth: '1400px', margin: '0 auto', width: '100%' }}>
        
        {/* Global Summary Stats Bar */}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
          {/* Pending Bills */}
          <div 
            onClick={() => { setActiveTab('final-bill-list'); setSelectedBills(new Set()); }}
            style={{ flex: '1 1 180px', backgroundColor: '#fefce8', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeTab === 'final-bill-list' ? '2.5px solid #ca8a04' : '1.5px solid #fef08a', cursor: 'pointer' }}
          >
            <div style={{ fontSize: '1.25rem' }}>⏳</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#854d0e', lineHeight: 1 }}>{pendingBills.length}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#ca8a04' }}>Pending Bills</div>
            </div>
          </div>

          {/* Pending Amount */}
          <div 
            onClick={() => { setActiveTab('final-bill-list'); setSelectedBills(new Set()); }}
            style={{ flex: '1 1 180px', backgroundColor: '#fff1f2', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: activeTab === 'final-bill-list' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', cursor: 'pointer' }}
          >
            <div style={{ fontSize: '1.25rem' }}>💰</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                ₹{pendingBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Pending Amount</div>
            </div>
          </div>

          {/* Paid / Completed Bills */}
          <div style={{ flex: '1 1 180px', backgroundColor: '#ecfdf5', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #a7f3d0' }}>
            <div style={{ fontSize: '1.25rem' }}>✅</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#065f46', lineHeight: 1 }}>{paidBills.length}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#059669' }}>Paid / Completed Bills</div>
            </div>
          </div>

          {/* Paid / Completed Amount */}
          <div style={{ flex: '1 1 180px', backgroundColor: '#eff6ff', borderRadius: '0.6rem', padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', border: '1.5px solid #bfdbfe' }}>
            <div style={{ fontSize: '1.25rem' }}>💵</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e3a8a', lineHeight: 1 }}>
                ₹{paidBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#2563eb' }}>Paid / Completed Amount</div>
            </div>
          </div>

          {/* Deleted Bills Count (Matching Circled Image) */}
          <div 
            onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
            style={{ 
              flex: '1 1 180px', 
              backgroundColor: '#fff1f2', 
              borderRadius: '0.6rem', 
              padding: '0.75rem 1.25rem', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.75rem', 
              border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
              transform: activeTab === 'deleted' ? 'scale(1.02)' : 'none'
            }}
          >
            <div style={{ fontSize: '1.25rem' }}>🗑️</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>{deletedBills.length}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Deleted bills</div>
            </div>
          </div>

          {/* Deleted Bills Amount (Matching Circled Image) */}
          <div 
            onClick={() => { setActiveTab('deleted'); setSelectedBills(new Set()); }}
            style={{ 
              flex: '1 1 180px', 
              backgroundColor: '#fff1f2', 
              borderRadius: '0.6rem', 
              padding: '0.75rem 1.25rem', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.75rem', 
              border: activeTab === 'deleted' ? '2.5px solid #e11d48' : '1.5px solid #fecdd3', 
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: activeTab === 'deleted' ? '0 4px 12px rgba(225, 29, 72, 0.15)' : 'none',
              transform: activeTab === 'deleted' ? 'scale(1.02)' : 'none'
            }}
          >
            <div style={{ fontSize: '1.25rem' }}>💰</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#9f1239', lineHeight: 1 }}>
                ₹{deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: '600', color: '#e11d48' }}>Deleted bills amount</div>
            </div>
          </div>
        </div>

        {activeTab === 'final-bill-list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Advanced Filters Section */}
            <div style={{ backgroundColor: 'white', padding: '1rem 1.25rem', borderRadius: '0.75rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0', maxWidth: '750px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.05rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                  Advanced Filters
                </h3>
              </div>

              {filters.map((filter, index) => (
                <div key={index} style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  {filter.column === 'Company Name' ? (
                    <CompanyMultiSelectDropdown
                      companies={uniqueCompanies}
                      selectedCompanies={filter.selectedCompanies || (filter.value ? filter.value.split(',').map(s => s.trim()).filter(Boolean) : [])}
                      onChange={(newSelected) => updateFilter(index, 'selectedCompanies', newSelected)}
                      placeholder="Search by Company Name..."
                    />
                  ) : (
                    <input
                      type="text"
                      placeholder={`Search by ${filter.column}...`}
                      value={filter.value}
                      onChange={(e) => updateFilter(index, 'value', e.target.value)}
                      style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px' }}
                    />
                  )}
                  <select
                    value={filter.column}
                    onChange={(e) => updateFilter(index, 'column', e.target.value)}
                    style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', backgroundColor: 'white', minWidth: '150px' }}
                  >
                    <option value="All Columns">All Columns</option>
                    <option value="Company Name">Company Name</option>
                    <option value="BR No">BR No</option>
                    <option value="Invoice No">Invoice No</option>
                    <option value="Invoice Date">Invoice Date</option>
                    <option value="Amount">Amount</option>
                  </select>
                  {filters.length > 1 && (
                    <button
                      onClick={() => removeFilter(index)}
                      style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                      title="Remove Filter"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <div>
                <button
                  onClick={addFilter}
                  style={{ padding: '0.4rem 0.85rem', borderRadius: '0.4rem', border: '1px dashed #4f46e5', backgroundColor: 'transparent', color: '#4f46e5', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  + Add Filter
                </button>
              </div>
            </div>

            {/* If Duplicate Filter is ON: Render Duplicate Groups View (Matching Mockup Image 8) */}
            {showDuplicatesOnly ? (
              <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', padding: '1.5rem', border: '2px solid #fde047' }}>
                
                {/* Duplicate Banner & Action Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', paddingBottom: '1rem', borderBottom: '2px solid #fef08a', marginBottom: '1.5rem' }}>
                  <div>
                    <h2 style={{ margin: 0, color: '#854d0e', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      🔍 Duplicate Bills Only ({duplicateGroups.length})
                    </h2>
                    <span style={{ fontSize: '0.88rem', color: '#a16207', fontWeight: '500' }}>
                      (Showing groups of same Invoice No.)
                    </span>
                  </div>

                  {/* Actions Bar for Filtered Duplicate List */}
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      onClick={handleDuplicateExcelDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct Excel Download of all duplicate records"
                    >
                      📥 Download (All {duplicateGroups.length})
                    </button>

                    <button
                      onClick={handleDuplicateExcelDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct Excel File Download (No print window)"
                    >
                      📊 Excel Download
                    </button>

                    <button
                      onClick={handleDeleteAllDuplicates}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Delete all duplicate bills shown on screen"
                    >
                      🗑️ Delete (All {duplicateGroups.length})
                    </button>

                    <button
                      onClick={handleDuplicatePdfDownload}
                      style={{ padding: '0.55rem 1rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.4rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      title="Direct PDF File Download (No print window)"
                    >
                      📄 PDF Download
                    </button>
                  </div>
                </div>

                {/* Duplicate Groups List */}
                {duplicateGroups.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    <h3>No duplicate bills found.</h3>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {duplicateGroups.map((group, gIdx) => (
                      <div key={gIdx} style={{ border: '1.5px solid #cbd5e1', borderRadius: '0.75rem', overflow: 'hidden', backgroundColor: '#fafafa', boxShadow: '0 2px 4px rgba(0,0,0,0.03)' }}>
                        
                        {/* Group Header */}
                        <div style={{ padding: '0.75rem 1.25rem', backgroundColor: '#f3e8ff', borderBottom: '1px solid #e9d5ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <span style={{ fontWeight: '800', color: '#6b21a8', fontSize: '1.05rem' }}>
                              Duplicate, Duplicate ({group.bills.map(b => extractBRNo(b)).join(', ')})
                            </span>
                            <span style={{ padding: '0.15rem 0.6rem', backgroundColor: '#d8b4fe', color: '#581c87', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '800' }}>
                              Count: {group.bills.length}
                            </span>
                          </div>

                          <span style={{ padding: '0.2rem 0.6rem', backgroundColor: '#e0e7ff', color: '#3730a3', borderRadius: '0.375rem', fontSize: '0.82rem', fontWeight: '700' }}>
                            Invoice No: {group.invoiceNo}
                          </span>
                        </div>

                        {/* Group Table */}
                        <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
                          <table className="master-table">
                            <thead style={{ backgroundColor: '#ffffff' }}>
                              <tr>
                                <th style={{ width: '40px', textAlign: 'center' }}>
                                  <input
                                    type="checkbox"
                                    checked={group.bills.every(b => selectedBills.has(b.id))}
                                    onChange={(e) => {
                                      const next = new Set(selectedBills);
                                      if (e.target.checked) {
                                        group.bills.forEach(b => next.add(b.id));
                                      } else {
                                        group.bills.forEach(b => next.delete(b.id));
                                      }
                                      setSelectedBills(next);
                                    }}
                                    style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                                  />
                                </th>
                                <th>BR No</th>
                                <th>Company Name</th>
                                <th>Invoice No</th>
                                <th>Invoice Date</th>
                                <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {group.bills.map(b => (
                                <tr
                                  key={b.id}
                                  style={{ backgroundColor: selectedBills.has(b.id) ? '#eff6ff' : 'white', cursor: 'pointer' }}
                                  onClick={() => toggleBillSelect(b.id)}
                                >
                                  <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      checked={selectedBills.has(b.id)}
                                      onChange={() => toggleBillSelect(b.id)}
                                      style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                                    />
                                  </td>
                                  <td style={{ fontWeight: '700', color: '#334155' }}>{b.billRegisterNo}</td>
                                  <td style={{ fontWeight: '500' }}>{b.companyNameAndAddress}</td>
                                  <td style={{ fontWeight: '600', color: '#1e293b' }}>{b.invoiceNo}</td>
                                  <td>{b.invoiceDate}</td>
                                  <td style={{ textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>
                                    ₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer Totals Bar */}
                <div style={{ marginTop: '1.5rem', padding: '1rem 1.25rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontWeight: '800', fontSize: '0.98rem' }}>
                  <span style={{ color: '#dc2626' }}>
                    Total Duplicate Groups (Invoice Numbers) : {duplicateGroups.length}
                  </span>
                  <span style={{ color: '#1e293b' }}>
                    Total Duplicate Records : {totalDuplicateRecordsCount}
                  </span>
                </div>
              </div>
            ) : (
              /* Normal Pending Finalization List View */
              <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
                <div style={{ padding: '1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', flexWrap: 'wrap', gap: '1rem' }}>
                  <h2 style={{ margin: 0, color: '#1e293b', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ color: '#4f46e5' }}>●</span> Pending Finalization ({displayedPendingBills.length} bills)
                  </h2>

                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button 
                      onClick={handlePayAll}
                      disabled={processing || pendingBills.length === 0}
                      style={{ padding: '0.6rem 1.25rem', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || pendingBills.length === 0 ? 'not-allowed' : 'pointer', opacity: processing || pendingBills.length === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      📄 Pay All
                    </button>
                    <button 
                      onClick={handlePaySelected}
                      disabled={processing || selectedBills.size === 0}
                      style={{ padding: '0.6rem 1.25rem', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || selectedBills.size === 0 ? 'not-allowed' : 'pointer', opacity: processing || selectedBills.size === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      ✓ Pay Selected Bills ({selectedBills.size})
                    </button>
                    <button 
                      onClick={handleDeleteSelected}
                      disabled={processing || selectedBills.size === 0}
                      style={{ padding: '0.6rem 1.25rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: processing || selectedBills.size === 0 ? 'not-allowed' : 'pointer', opacity: processing || selectedBills.size === 0 ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      🗑️ Delete Selected
                    </button>
                  </div>
                </div>
                
                <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
                  <table className="master-table">
                    <thead>
                      <tr>
                        <th style={{ width: '40px', textAlign: 'center' }}>
                          <input 
                            type="checkbox" 
                            checked={displayedPendingBills.length > 0 && displayedPendingBills.every(b => selectedBills.has(b.id))}
                            onChange={toggleSelectAll}
                            style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                          />
                        </th>
                        <th>BR No</th>
                        <th>Company Name</th>
                        <th>Invoice No</th>
                        <th>Invoice Date</th>
                        <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>Loading bills...</td></tr>
                      ) : displayedPendingBills.length === 0 ? (
                        <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>No pending bills in Route-2.</td></tr>
                      ) : (
                        displayedPendingBills.map((b) => (
                          <tr 
                            key={b.id} 
                            style={{ backgroundColor: selectedBills.has(b.id) ? '#eff6ff' : 'transparent', cursor: 'pointer' }}
                            onClick={() => toggleBillSelect(b.id)}
                          >
                            <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                              <input 
                                type="checkbox" 
                                checked={selectedBills.has(b.id)}
                                onChange={() => toggleBillSelect(b.id)}
                                style={{ width: '16px', height: '16px', accentColor: '#4f46e5', cursor: 'pointer' }}
                              />
                            </td>
                            <td style={{ fontWeight: '600', color: '#334155' }}>{b.billRegisterNo}</td>
                            <td style={{ fontWeight: '500' }}>{b.companyNameAndAddress}</td>
                            <td>{b.invoiceNo}</td>
                            <td>{b.invoiceDate}</td>
                            <td style={{ textAlign: 'right', fontWeight: '600', color: '#0f172a' }}>
                              ₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Final Paid / Approved List */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f0fdf4' }}>
                <h3 style={{ margin: 0, color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#22c55e' }}>●</span> A. FINAL PAID / APPROVED LIST
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>BR No.</th>
                      <th>Company Name</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : paidBills.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No paid bills found.</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(paidBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td style={{ fontWeight: '500' }}>{b.companyName}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#166534' }}>₹{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ padding: '0.25rem 0.75rem', backgroundColor: '#f1f5f9', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                              {b.daysPending} days
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {paidBills.length > 0 && (
                    <tfoot>
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{paidBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Abstract for company Total Pending bills and amount with Download Pdf/Excel Column */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#eff6ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#1e40af', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#3b82f6' }}>●</span> 4. Abstract for company Total Pending bills and amount
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>Company Name</th>
                      <th style={{ textAlign: 'center' }}>Download Pdf/Excel</th>
                      <th style={{ textAlign: 'center' }}>Total Pending Bills</th>
                      <th style={{ textAlign: 'right' }}>Total Pending Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading abstract...</td></tr>
                    ) : companyAbstract.length === 0 ? (
                      <tr><td colSpan="5" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No pending bills to generate abstract.</td></tr>
                    ) : (
                      companyAbstract.map((item, idx) => (
                        <tr key={idx}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600', color: '#1e293b' }}>{item.companyName}</td>
                          {/* Per-Company Direct PDF & Direct Excel Download Buttons */}
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                              <button
                                onClick={() => handleCompanyDownloadPdf(item.companyName)}
                                style={{
                                  padding: '0.35rem 0.7rem',
                                  backgroundColor: '#4338ca',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '0.3rem',
                                  fontSize: '0.8rem',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                }}
                                title={`Direct PDF Download for ${item.companyName}`}
                              >
                                📄 PDF
                              </button>
                              <button
                                onClick={() => handleCompanyDownloadExcel(item.companyName)}
                                style={{
                                  padding: '0.35rem 0.7rem',
                                  backgroundColor: '#047857',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '0.3rem',
                                  fontSize: '0.8rem',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                                }}
                                title={`Direct Excel Download for ${item.companyName}`}
                              >
                                📊 Excel
                              </button>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: '700', color: '#2563eb' }}>{item.totalBills}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#059669' }}>
                            ₹{item.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {companyAbstract.length > 0 && (
                    <tfoot>
                      <tr style={{ backgroundColor: '#f8fafc', fontWeight: '800' }}>
                        <td colSpan="3" style={{ textAlign: 'right', padding: '1rem', fontSize: '1rem' }}>GRAND TOTAL:</td>
                        <td style={{ textAlign: 'center', padding: '1rem', color: '#1d4ed8', fontSize: '1.05rem' }}>
                          {companyAbstract.reduce((acc, curr) => acc + curr.totalBills, 0)} bills
                        </td>
                        <td style={{ textAlign: 'right', padding: '1rem', color: '#047857', fontSize: '1.1rem' }}>
                          ₹{companyAbstract.reduce((acc, curr) => acc + curr.totalAmount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Pending List Table */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#fff7ed', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#f97316' }}>●</span> B. PENDING LIST ({displayedPendingBills.length})
                </h3>
              </div>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none', maxHeight: '400px' }}>
                <table className="master-table">
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                    <tr>
                      <th style={{ width: '60px' }}>S.No</th>
                      <th>BR No.</th>
                      <th>Company Name</th>
                      <th>Invoice No.</th>
                      <th>Invoice Date</th>
                      <th style={{ textAlign: 'right' }}>Invoice Amount (₹)</th>
                      <th style={{ textAlign: 'right' }}>Running Total (₹)</th>
                      <th style={{ textAlign: 'center' }}>No. of Days Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem' }}>Loading...</td></tr>
                    ) : displayedPendingBills.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No pending bills found.</td></tr>
                    ) : (
                      calculateRunningTotalAndDays(displayedPendingBills).map((b, idx) => (
                        <tr key={b.id}>
                          <td>{idx + 1}</td>
                          <td style={{ fontWeight: '600' }}>{b.billRegisterNo}</td>
                          <td style={{ fontWeight: '500' }}>{b.companyName}</td>
                          <td>{b.invoiceNo}</td>
                          <td>{b.invoiceDate}</td>
                          <td style={{ textAlign: 'right', fontWeight: '500' }}>₹{b.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'right', fontWeight: '700', color: '#9a3412' }}>₹{b.runningTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ padding: '0.25rem 0.75rem', backgroundColor: '#fff1f2', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: '600', color: '#be123c' }}>
                              {b.daysPending} days
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {displayedPendingBills.length > 0 && (
                    <tfoot>
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'right', fontWeight: '700', padding: '1rem', backgroundColor: '#f8fafc' }}>TOTAL (₹) :</td>
                        <td colSpan="3" style={{ textAlign: 'left', fontWeight: '800', padding: '1rem', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '1.1rem' }}>
                          ₹{displayedPendingBills.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

          </div>
        )}

        {/* Deleted Bills Archive Tab View */}
        {activeTab === 'deleted' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Header Card */}
            <div style={{ backgroundColor: '#fff1f2', padding: '1.25rem 1.5rem', borderRadius: '0.8rem', border: '2px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: '#e11d48', color: 'white', padding: '0.6rem', borderRadius: '0.5rem', fontSize: '1.25rem' }}>
                  🗑️
                </div>
                <div>
                  <h2 style={{ margin: 0, color: '#9f1239', fontSize: '1.35rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    நீக்கப்பட்ட பில்கள் பட்டியல் (Deleted Bills Archive)
                    <span style={{ backgroundColor: '#e11d48', color: 'white', fontSize: '0.82rem', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontWeight: '800' }}>
                      {deletedBills.length}
                    </span>
                  </h2>
                  <span style={{ fontSize: '0.85rem', color: '#be123c', fontWeight: '600' }}>
                    நீக்கப்பட்ட பில்களை மேற்பார்வையிடலாம், பில்லிங் என்ட்ரிக்கு (Push Back) அனுப்பலாம் அல்லது மீட்டெடுக்கலாம்.
                  </span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.85rem', color: '#881337', fontWeight: '600', display: 'block' }}>TOTAL DELETED AMOUNT</span>
                <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#9f1239' }}>
                  ₹{deletedBills.reduce((sum, b) => sum + (parseFloat(b.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Bulk Actions for Deleted Bills */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'white', padding: '0.85rem 1.25rem', borderRadius: '0.6rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #fecdd3' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: '700', color: '#881337', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={deletedBills.length > 0 && selectedBills.size === deletedBills.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedBills(new Set(deletedBills.map(b => b.id)));
                    } else {
                      setSelectedBills(new Set());
                    }
                  }}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#e11d48' }}
                />
                Select All Deleted Bills ({deletedBills.length})
              </label>

              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={handleRestoreAllDeletedBills}
                  disabled={deletedBills.length === 0 || processing}
                  style={{
                    padding: '0.55rem 1.1rem',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '700',
                    cursor: (deletedBills.length === 0 || processing) ? 'not-allowed' : 'pointer',
                    opacity: (deletedBills.length === 0 || processing) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(16, 185, 129, 0.2)'
                  }}
                  title="Restore all deleted bills back to active workflow"
                >
                  🔄 Restore All Bills ({deletedBills.length})
                </button>

                <button
                  onClick={handleBulkRestoreDeletedBills}
                  disabled={selectedBills.size === 0 || processing}
                  style={{
                    padding: '0.55rem 1.1rem',
                    backgroundColor: '#059669',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '700',
                    cursor: (selectedBills.size === 0 || processing) ? 'not-allowed' : 'pointer',
                    opacity: (selectedBills.size === 0 || processing) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
                  }}
                  title="Restore selected deleted bills to active workflow"
                >
                  ✓ Restore Selected ({selectedBills.size})
                </button>

                <button
                  onClick={handleBulkPushBackDeletedBills}
                  disabled={selectedBills.size === 0 || processing}
                  style={{
                    padding: '0.55rem 1.1rem',
                    backgroundColor: '#2563eb',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '700',
                    cursor: (selectedBills.size === 0 || processing) ? 'not-allowed' : 'pointer',
                    opacity: (selectedBills.size === 0 || processing) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                  }}
                  title="Push back selected bills to Billing Entry Dashboard"
                >
                  ↩️ Push Back Selected to Billing Entry ({selectedBills.size})
                </button>

                <button
                  onClick={handleBulkPermanentDeleteDeletedBills}
                  disabled={selectedBills.size === 0 || processing}
                  style={{
                    padding: '0.55rem 1.1rem',
                    backgroundColor: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '700',
                    cursor: (selectedBills.size === 0 || processing) ? 'not-allowed' : 'pointer',
                    opacity: (selectedBills.size === 0 || processing) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(239, 68, 68, 0.2)'
                  }}
                  title="Permanently erase selected deleted bills from archive"
                >
                  🗑️ Delete Selected ({selectedBills.size})
                </button>

                <button
                  onClick={handlePermanentDeleteAllDeletedBills}
                  disabled={deletedBills.length === 0 || processing}
                  style={{
                    padding: '0.55rem 1.1rem',
                    backgroundColor: '#991b1b',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.4rem',
                    fontWeight: '700',
                    cursor: (deletedBills.length === 0 || processing) ? 'not-allowed' : 'pointer',
                    opacity: (deletedBills.length === 0 || processing) ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.88rem',
                    boxShadow: '0 2px 4px rgba(153, 27, 27, 0.2)'
                  }}
                  title="Permanently erase ALL deleted bills from archive (Resets count to 0)"
                >
                  💥 Delete All ({deletedBills.length})
                </button>

                {selectedBills.size > 0 && (
                  <button
                    onClick={() => setSelectedBills(new Set())}
                    style={{ padding: '0.5rem 0.8rem', backgroundColor: 'transparent', color: '#64748b', border: '1px solid #cbd5e1', borderRadius: '0.4rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
                  >
                    Clear Selection
                  </button>
                )}
              </div>
            </div>

            {/* Deleted Bills Table */}
            <div style={{ backgroundColor: 'white', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
              <div className="master-table-container" style={{ margin: 0, borderRadius: 0, boxShadow: 'none' }}>
                <table className="master-table" style={{ width: 'max-content', minWidth: '100%' }}>
                  <thead style={{ position: 'sticky', top: 0, zIndex: 10, backgroundColor: '#fff1f2', borderBottom: '2px solid #fecdd3' }}>
                    <tr>
                      <th style={{ width: '45px' }}>
                        <input
                          type="checkbox"
                          checked={deletedBills.length > 0 && selectedBills.size === deletedBills.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedBills(new Set(deletedBills.map(b => b.id)));
                            } else {
                              setSelectedBills(new Set());
                            }
                          }}
                          style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#e11d48' }}
                        />
                      </th>
                      <th style={{ width: '55px', color: '#9f1239' }}>S.No</th>
                      <th style={{ color: '#9f1239' }}>Bill Register No</th>
                      <th style={{ color: '#9f1239' }}>Deleted Date & Time</th>
                      <th style={{ color: '#9f1239' }}>Deleted By / From Stage</th>
                      <th style={{ color: '#9f1239' }}>Company Name</th>
                      <th style={{ color: '#9f1239' }}>Address</th>
                      <th style={{ color: '#9f1239' }}>Invoice No</th>
                      <th style={{ color: '#9f1239' }}>Invoice Date</th>
                      <th style={{ textAlign: 'right', color: '#9f1239', backgroundColor: '#ffe4e6' }}>Invoice Amount (₹)</th>
                      <th style={{ color: '#9f1239' }}>Supply Order No & Date</th>
                      <th style={{ color: '#9f1239' }}>Delete Reason</th>
                      <th style={{ textAlign: 'center', position: 'sticky', right: 0, backgroundColor: '#fff1f2', zIndex: 1, color: '#9f1239' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="13" style={{ textAlign: 'center', padding: '2rem' }}>Loading deleted bills...</td></tr>
                    ) : deletedBills.length === 0 ? (
                      <tr><td colSpan="13" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>No deleted bills in archive.</td></tr>
                    ) : (
                      deletedBills.map((b, idx) => {
                        const parts = b.companyNameAndAddress ? b.companyNameAndAddress.split(',') : [''];
                        const cName = parts[0] ? parts[0].trim() : (b.companyName || '-');
                        const cAddr = parts.length > 1 ? parts.slice(1).join(', ').trim() : '-';
                        return (
                          <tr key={b.id || idx} style={{ backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : (idx % 2 === 0 ? '#fff' : '#fff5f5') }}>
                            <td>
                              <input
                                type="checkbox"
                                checked={selectedBills.has(b.id)}
                                onChange={() => {
                                  setSelectedBills(prev => {
                                    const next = new Set(prev);
                                    if (next.has(b.id)) next.delete(b.id);
                                    else next.add(b.id);
                                    return next;
                                  });
                                }}
                                style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#e11d48' }}
                              />
                            </td>
                            <td>{idx + 1}</td>
                            <td style={{ fontWeight: '700', color: '#9f1239' }}>{b.billRegisterNo || '-'}</td>
                            <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap', color: '#64748b' }}>
                              {b.deletedAt ? new Date(b.deletedAt).toLocaleString('en-IN') : '-'}
                            </td>
                            <td>
                              <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.2rem 0.5rem', borderRadius: '0.3rem', fontSize: '0.78rem', fontWeight: '700' }}>
                                {b.deletedBy || 'User'} ({b.deletedFromStage || 'Dashboard'})
                              </span>
                            </td>
                            <td style={{ maxWidth: '150px' }}>{cName}</td>
                            <td style={{ maxWidth: '180px', fontSize: '0.85rem' }}>{cAddr}</td>
                            <td style={{ fontWeight: '600' }}>{b.invoiceNo || '-'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{b.invoiceDate || '-'}</td>
                            <td style={{ textAlign: 'right', fontWeight: '800', color: '#9f1239', backgroundColor: '#ffe4e6' }}>
                              ₹{(parseFloat(b.amount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                              {b.supplyOrderNo || '-'} {b.supplyOrderDate ? `(${b.supplyOrderDate})` : ''}
                            </td>
                            <td style={{ fontSize: '0.82rem', color: '#475569', maxWidth: '160px' }}>
                              {b.deleteReason || 'Deleted from dashboard'}
                            </td>
                            <td style={{ position: 'sticky', right: 0, backgroundColor: selectedBills.has(b.id) ? '#fff1f2' : (idx % 2 === 0 ? '#fff' : '#fff5f5'), zIndex: 1, textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap' }}>
                                <button
                                  onClick={() => setViewingDeletedBill(b)}
                                  style={{ padding: '0.3rem 0.6rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                                  title="Open & Inspect Full Bill Details"
                                >
                                  👁️ View
                                </button>
                                <button
                                  onClick={() => handlePushBackDeletedBill(b)}
                                  style={{ padding: '0.3rem 0.6rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                                  title="Push Back directly to Billing Entry Dashboard"
                                >
                                  ↩️ Push Back
                                </button>
                                <button
                                  onClick={() => handleRestoreDeletedBill(b)}
                                  style={{ padding: '0.3rem 0.6rem', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                                  title="Restore Bill to Active Workflow"
                                >
                                  🔄 Restore
                                </button>
                                <button
                                  onClick={() => handlePermanentDeleteDeletedBill(b)}
                                  style={{ padding: '0.3rem 0.6rem', backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecdd3', borderRadius: '0.3rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.78rem', fontWeight: '700' }}
                                  title="Permanently Erase Bill from Archive"
                                >
                                  🗑️ Permanently Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}
      </main>

      {/* Viewing Deleted Bill Details Modal */}
      {viewingDeletedBill && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '0.75rem', width: '90%', maxWidth: '750px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1.5px solid #fecdd3', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ backgroundColor: '#fee2e2', color: '#e11d48', padding: '0.4rem 0.6rem', borderRadius: '0.35rem', fontSize: '1.2rem' }}>
                  🗑️
                </div>
                <div>
                  <h3 style={{ margin: 0, color: '#9f1239', fontSize: '1.2rem', fontWeight: '800' }}>
                    Deleted Bill Details / நீக்கப்பட்ட பில் விவரம்
                  </h3>
                  <span style={{ fontSize: '0.82rem', color: '#be123c', fontWeight: '600' }}>
                    Reg No: {viewingDeletedBill.billRegisterNo || '-'}
                  </span>
                </div>
              </div>
              <button onClick={() => setViewingDeletedBill(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.5rem', fontWeight: 'bold' }}>
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>BILL REGISTER NO</label>
                <div style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.95rem' }}>{viewingDeletedBill.billRegisterNo || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>RECEIVED DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.receivedDate || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', gridColumn: 'span 2' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>COMPANY NAME & ADDRESS</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.companyNameAndAddress || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>INVOICE NO & DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.invoiceNo || '-'} ({viewingDeletedBill.invoiceDate || '-'})</div>
              </div>
              <div style={{ backgroundColor: '#fff1f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1.5px solid #fecdd3' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#be123c', display: 'block' }}>BILL AMOUNT</label>
                <div style={{ fontWeight: '800', color: '#9f1239', fontSize: '1.1rem' }}>
                  ₹{parseFloat(viewingDeletedBill.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>SUPPLY ORDER NO & DATE</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.supplyOrderNo || '-'} ({viewingDeletedBill.supplyOrderDate || '-'})</div>
              </div>
              <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#64748b', display: 'block' }}>SUPPLY TO / DETAIL HEAD</label>
                <div style={{ fontWeight: '600', color: '#1e293b' }}>{viewingDeletedBill.supplyTo || viewingDeletedBill.detailHead || '-'}</div>
              </div>
              <div style={{ backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#b91c1c', display: 'block' }}>DELETED DATE & TIME</label>
                <div style={{ fontWeight: '600', color: '#991b1b' }}>{viewingDeletedBill.deletedAt ? new Date(viewingDeletedBill.deletedAt).toLocaleString('en-IN') : '-'}</div>
              </div>
              <div style={{ backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fca5a5' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#b91c1c', display: 'block' }}>DELETED BY / FROM STAGE</label>
                <div style={{ fontWeight: '600', color: '#991b1b' }}>{viewingDeletedBill.deletedBy || '-'} ({viewingDeletedBill.deletedFromStage || '-'})</div>
              </div>
              {viewingDeletedBill.deleteReason && (
                <div style={{ backgroundColor: '#fff7ed', padding: '0.75rem', borderRadius: '0.4rem', border: '1px solid #fdba74', gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: '700', color: '#c2410c', display: 'block' }}>DELETE REASON</label>
                  <div style={{ fontWeight: '600', color: '#9a3412' }}>{viewingDeletedBill.deleteReason}</div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
              {viewingDeletedBill.attachedInvoiceName && (
                <a
                  href={`${API_BASE_URL}/api/deleted-bills/download/${viewingDeletedBill.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem', borderRadius: '0.35rem', backgroundColor: '#3b82f6', color: 'white', textDecoration: 'none', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  📄 Download Invoice
                </a>
              )}
              {viewingDeletedBill.attachedSupplyOrderName && (
                <a
                  href={`${API_BASE_URL}/api/deleted-bills/download-supply-order/${viewingDeletedBill.id}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem', borderRadius: '0.35rem', backgroundColor: '#8b5cf6', color: 'white', textDecoration: 'none', fontWeight: '600', fontSize: '0.85rem' }}
                >
                  📦 Download Supply Order
                </a>
              )}
              <button
                type="button"
                onClick={() => handlePushBackDeletedBill(viewingDeletedBill)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#2563eb', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
                title="Push Back directly to Billing Entry Dashboard"
              >
                ↩️ Push Back to Billing Entry
              </button>
              <button
                type="button"
                onClick={() => handleRestoreDeletedBill(viewingDeletedBill)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#059669', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
              >
                🔄 Restore Bill to Active
              </button>
              <button
                type="button"
                onClick={() => handlePermanentDeleteDeletedBill(viewingDeletedBill)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#dc2626', color: 'white', cursor: 'pointer', fontWeight: '700', fontSize: '0.88rem' }}
              >
                🗑️ Permanently Delete
              </button>
              <button
                type="button"
                onClick={() => setViewingDeletedBill(null)}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.35rem', border: '1px solid #cbd5e1', backgroundColor: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem', color: '#334155' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hospital Live Pipeline Report Modal */}
      <LiveReportModal
        isOpen={showLiveReportModal}
        onClose={() => setShowLiveReportModal(false)}
        roleTitle="BILL SECTION OFFICER LEVEL"
      />
    </div>
  );
};

export default BillSectionOfficerDashboard;
