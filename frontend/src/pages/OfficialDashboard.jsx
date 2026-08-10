import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, Check, X, Clock, UserCheck, Lock, Unlock } from 'lucide-react';
import './OfficialDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const FILTER_COLUMNS = [
  'Name', 'Email', 'Phone', 'Status', 'Role', 'Access Level'
];

const OfficialDashboard = () => {
  const [pendingAdmins, setPendingAdmins] = useState([]);
  const [grantedAdmins, setGrantedAdmins] = useState([]);
  const [pendingBillAccesses, setPendingBillAccesses] = useState([]);
  const [grantedBillAccesses, setGrantedBillAccesses] = useState([]);
  const [pendingStockOfficers, setPendingStockOfficers] = useState([]);
  const [grantedStockOfficers, setGrantedStockOfficers] = useState([]);
  const [pendingAssistants, setPendingAssistants] = useState([]);
  const [grantedAssistants, setGrantedAssistants] = useState([]);
  const [pendingLetters, setPendingLetters] = useState([]);
  const [grantedLetters, setGrantedLetters] = useState([]);
  const [pendingAccounts, setPendingAccounts] = useState([]);
  const [grantedAccounts, setGrantedAccounts] = useState([]);
  const [pendingStockReceived, setPendingStockReceived] = useState([]);
  const [grantedStockReceived, setGrantedStockReceived] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('admins'); // 'admins', 'billing', 'stock', 'distribute', 'assistant', 'granted'
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '' }]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchAllPending();
  }, []);

  const fetchAllPending = async () => {
    setLoading(true);
    setError('');
    try {
      const endpoints = {
        adminPending: '/api/admin/pending',
        billPending: '/api/bill-register-access/pending',
        stockPending: '/api/stock-officer-access/pending',
        assistantPending: '/api/assistant-access/pending',
        letterPending: '/api/letters/pending',
        adminGranted: '/api/admin/granted',
        billGranted: '/api/bill-register-access/granted',
        stockGranted: '/api/stock-officer-access/granted',
        assistantGranted: '/api/assistant-access/granted',
        letterGranted: '/api/letters/granted',
        accountsPending: '/api/accounts-access/pending',
        accountsGranted: '/api/accounts-access/granted',
        stockReceivedPending: '/api/stock-received-access/pending',
        stockReceivedGranted: '/api/stock-received-access/granted'
      };

      const results = {};
      await Promise.all(
        Object.entries(endpoints).map(async ([key, path]) => {
          try {
            const res = await fetch(`${API_BASE_URL}${path}`);
            if (res.ok) {
              results[key] = await res.json();
            } else {
              console.warn(`Endpoint ${path} returned status ${res.status}`);
              results[key] = [];
            }
          } catch (e) {
            console.error(`Failed to fetch from ${path}`, e);
            results[key] = [];
          }
        })
      );

      setPendingAdmins(results.adminPending || []);
      setPendingBillAccesses(results.billPending || []);
      setPendingStockOfficers(results.stockPending || []);
      setPendingAssistants(results.assistantPending || []);
      setPendingLetters(results.letterPending || []);
      setPendingAccounts(results.accountsPending || []);
      setPendingStockReceived(results.stockReceivedPending || []);

      setGrantedAdmins(results.adminGranted || []);
      setGrantedBillAccesses(results.billGranted || []);
      setGrantedStockOfficers(results.stockGranted || []);
      setGrantedAssistants(results.assistantGranted || []);
      setGrantedLetters(results.letterGranted || []);
      setGrantedAccounts(results.accountsGranted || []);
      setGrantedStockReceived(results.stockReceivedGranted || []);

    } catch (err) {
      setError('Failed to fetch pending requests');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveAdmin = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/approve/${id}`, { method: 'PUT' });
      if (response.ok) {
        setPendingAdmins(pendingAdmins.filter(admin => admin.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve admin', err);
    }
  };

  const handleTogglePauseGeneric = async (id, endpoint, fetchEndpoint, setter) => {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}/${id}`, { method: 'PUT' });
      if (response.ok) {
        const res = await fetch(`${API_BASE_URL}${fetchEndpoint}`);
        setter(await res.json());
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to toggle pause');
      }
    } catch (err) {
      console.error('Failed to toggle pause', err);
    }
  };

  const handleRemoveGrantedGeneric = async (id, endpoint, fetchEndpoint, setter, dataState) => {
    if (!window.confirm('Are you sure you want to completely remove this granted user?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setter(dataState.filter(user => user.id !== id));
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to remove user');
      }
    } catch (err) {
      console.error('Failed to remove granted user', err);
    }
  };

  const handleRejectAdmin = async (id) => {
    if (!window.confirm('Are you sure you want to completely remove this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reject/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setPendingAdmins(pendingAdmins.filter(admin => admin.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject admin', err);
    }
  };

  const handleApproveBillAccess = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-register-access/approve/${id}`, { method: 'PUT' });
      if (response.ok) {
        setPendingBillAccesses(pendingBillAccesses.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve bill access', err);
    }
  };

  const handleRejectBillAccess = async (id) => {
    if (!window.confirm('Are you sure you want to completely remove this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-register-access/reject/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setPendingBillAccesses(pendingBillAccesses.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject bill access', err);
    }
  };

  const handleApproveStockOfficer = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      if (response.ok) {
        setPendingStockOfficers(pendingStockOfficers.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve stock officer', err);
    }
  };

  const handleRejectStockOfficer = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-officer-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingStockOfficers(pendingStockOfficers.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject stock officer', err);
    }
  };

  const handleApproveStockReceived = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-received-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      if (response.ok) {
        setPendingStockReceived(pendingStockReceived.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve stock received', err);
    }
  };

  const handleRejectStockReceived = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-received-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingStockReceived(pendingStockReceived.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject stock received', err);
    }
  };

  const handleApproveDistributeOfficer = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/distribute-officer-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      if (response.ok) {
        setPendingDistributeOfficers(pendingDistributeOfficers.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve distribute officer', err);
    }
  };

  const handleRejectDistributeOfficer = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/distribute-officer-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingDistributeOfficers(pendingDistributeOfficers.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject distribute officer', err);
    }
  };

  const handleApproveAssistant = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      if (response.ok) {
        setPendingAssistants(pendingAssistants.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve assistant', err);
    }
  };

  const handleRejectAssistant = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/assistant-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingAssistants(pendingAssistants.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject assistant', err);
    }
  };

  const handleApproveLetters = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/letters/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      if (response.ok) {
        setPendingLetters(pendingLetters.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve letters staff', err);
    }
  };

  const handleRejectLetters = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/letters/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingLetters(pendingLetters.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject letters staff', err);
    }
  };

  const handleApproveAccounts = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'APPROVED' })
      });
      if (response.ok) {
        setPendingAccounts(pendingAccounts.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to approve accounts officer', err);
    }
  };

  const handleRejectAccounts = async (id) => {
    if (!window.confirm('Are you sure you want to reject this candidate?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/accounts-access/${id}/status`, { 
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' })
      });
      if (response.ok) {
        setPendingAccounts(pendingAccounts.filter(access => access.id !== id));
      }
    } catch (err) {
      console.error('Failed to reject accounts officer', err);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate('/official-login');
  };

  const handleTogglePendingBillsAccess = async (id, setter) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-register-access/toggle-pending-bills/${id}`, { method: 'PUT' });
      if (response.ok) {
        const res = await fetch(`${API_BASE_URL}/api/bill-register-access/granted`);
        if (res.ok) {
          setter(await res.json());
        }
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to toggle pending bills access');
      }
    } catch (err) {
      console.error('Failed to toggle pending bills access', err);
    }
  };

  const handleToggleBulkUploadAccess = async (id, setter) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bill-register-access/toggle-bulk-upload/${id}`, { method: 'PUT' });
      if (response.ok) {
        const res = await fetch(`${API_BASE_URL}/api/bill-register-access/granted`);
        if (res.ok) {
          setter(await res.json());
        }
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to toggle bulk upload access');
      }
    } catch (err) {
      console.error('Failed to toggle bulk upload access', err);
    }
  };

  const handleTogglePatientIdEdit = async (id, setter) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/${id}/toggle-patient-id-edit`, { method: 'PUT' });
      if (response.ok) {
        const res = await fetch(`${API_BASE_URL}/api/admin/granted`);
        if (res.ok) {
          setter(await res.json());
        }
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to toggle Patient ID edit access');
      }
    } catch (err) {
      console.error('Failed to toggle Patient ID edit access', err);
    }
  };



  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '' }]);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters.length ? newFilters : [{ column: 'All Columns', value: '' }]);
  };

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    setFilters(newFilters);
  };

  const applyFilter = (dataList) => {
    return dataList.filter(item => {
      return filters.every(filter => {
        const searchColumn = filter.column;
        const query = filter.value ? filter.value.toLowerCase().trim() : '';
        if (!query) return true;

        const checkMatch = (val) => {
          if (val == null) return false;
          return val.toString().toLowerCase().includes(query);
        };

        if (searchColumn === 'All Columns') {
          return (
            checkMatch(item.name) ||
            checkMatch(item.email) ||
            checkMatch(item.phone || item.phoneNumber) ||
            checkMatch(item._section || item.officerType || item.assistantType) ||
            checkMatch(item.status)
          );
        }

        const valueToCheck = (() => {
          switch (searchColumn) {
            case 'Name': return item.name;
            case 'Email': return item.email;
            case 'Phone': return item.phone || item.phoneNumber;
            case 'Role': return item._section || item.officerType || item.assistantType;
            case 'Status': return item.status;
            default: return null;
          }
        })();

        return checkMatch(valueToCheck);
      });
    });
  };

  const renderTable = (data, handleApprove, handleReject, typeField = null, typeLabel = 'Role') => {
    if (data.length === 0) {
      return (
        <div className="empty-state">
          <UserCheck size={48} className="empty-icon" />
          <h3>All Caught Up!</h3>
          <p>There are no pending registrations to review.</p>
        </div>
      );
    }

    return (
      <table className="official-table">
        <thead>
          <tr>
            <th>Name</th>
            {typeField && <th>{typeLabel}</th>}
            <th>Email</th>
            <th>Phone</th>
            <th>Registration Date</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {applyFilter(data).map(item => (
            <tr key={item.id}>
              <td><strong>{item.name}</strong></td>
              {typeField && <td><span className="badge" style={{backgroundColor: '#e2e8f0', padding: '0.25rem 0.5rem', borderRadius: '0.25rem', color: '#1e293b', fontWeight: '500'}}>{item[typeField]}</span></td>}
              <td>{item.email}</td>
              <td>{item.phone || item.phoneNumber || 'N/A'}</td>
              <td>{new Date(item.createdAt).toLocaleString()}</td>
              <td>
                <span className="status-badge pending">
                  <Clock size={14} /> Pending
                </span>
              </td>
              <td className="action-cell">
                <button 
                  className="btn-action approve" 
                  onClick={() => handleApprove(item.id)}
                  title="Approve Account"
                >
                  <Check size={18} /> Approve
                </button>
                <button 
                  className="btn-action reject" 
                  onClick={() => handleReject(item.id)}
                  title="Reject Account"
                >
                  <X size={18} /> Reject
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const renderPendingBillsAccessTable = () => {
    if (grantedBillAccesses.length === 0) {
      return (
        <div className="empty-state">
          <UserCheck size={48} className="empty-icon" />
          <h3>No Billing Staff</h3>
          <p>There are no active billing staff members registered.</p>
        </div>
      );
    }

    return (
      <table className="official-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Account Status</th>
            <th>Pending Bills Access</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {applyFilter(grantedBillAccesses).map(item => (
            <tr key={item.id}>
              <td><strong>{item.name}</strong></td>
              <td>{item.email}</td>
              <td>{item.phone || 'N/A'}</td>
              <td>
                <span className={`status-badge ${item.status === 'PAUSED' ? 'reject' : 'approve'}`} style={{color: item.status === 'PAUSED' ? '#ef4444' : '#10b981', backgroundColor: item.status === 'PAUSED' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)'}}>
                  {item.status === 'PAUSED' ? <X size={14} /> : <Check size={14} />} {item.status}
                </span>
              </td>
              <td>
                <span className={`status-badge ${item.pendingBillsAccess ? 'approve' : 'reject'}`} style={{color: item.pendingBillsAccess ? '#10b981' : '#ef4444', backgroundColor: item.pendingBillsAccess ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'}}>
                  {item.pendingBillsAccess ? <Unlock size={14} /> : <Lock size={14} />} {item.pendingBillsAccess ? 'APPROVED' : 'LOCKED'}
                </span>
              </td>
              <td className="action-cell">
                <button 
                  className={`btn-action ${item.pendingBillsAccess ? 'reject' : 'approve'}`} 
                  onClick={() => handleTogglePendingBillsAccess(item.id, setGrantedBillAccesses)}
                  style={{
                    marginRight: '0.5rem',
                    borderColor: item.pendingBillsAccess ? '#ef4444' : '#3b82f6',
                    color: 'white',
                    backgroundColor: item.pendingBillsAccess ? '#ef4444' : '#3b82f6',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                  title={item.pendingBillsAccess ? 'Revoke Access' : 'Approve Access'}
                >
                  {item.pendingBillsAccess ? <Lock size={16} /> : <Check size={16} />}
                  {item.pendingBillsAccess ? 'Revoke Access' : 'Approve Access'}
                </button>
                
                <button 
                  className={`btn-action ${item.status === 'PAUSED' ? 'approve' : 'reject'}`} 
                  onClick={() => handleTogglePauseGeneric(item.id, '/api/bill-register-access/toggle-pause', '/api/bill-register-access/granted', setGrantedBillAccesses)}
                  title={item.status === 'PAUSED' ? 'Resume Access' : 'Pause Access'}
                >
                  {item.status === 'PAUSED' ? <Check size={18} /> : <Clock size={18} />} {item.status === 'PAUSED' ? 'Resume' : 'Pause'}
                </button>
                
                <button 
                  className="btn-action reject" 
                  onClick={() => handleRemoveGrantedGeneric(item.id, '/api/bill-register-access/remove', '/api/bill-register-access/granted', setGrantedBillAccesses, grantedBillAccesses)}
                  title="Completely Remove Access"
                >
                  <X size={18} /> Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const renderGrantedSection = () => {
    const combinedData = [
      ...grantedAdmins.map(u => ({ ...u, _section: 'Admission Admin', _toggleEndpoint: '/api/admin/toggle-pause', _fetchEndpoint: '/api/admin/granted', _setter: setGrantedAdmins, _originalData: grantedAdmins })),
      ...grantedBillAccesses.map(u => ({ ...u, _section: 'Billing Staff', _toggleEndpoint: '/api/bill-register-access/toggle-pause', _fetchEndpoint: '/api/bill-register-access/granted', _setter: setGrantedBillAccesses, _originalData: grantedBillAccesses })),
      ...grantedStockOfficers.map(u => ({ ...u, _section: `Stock Officer - ${u.officerType}`, _toggleEndpoint: '/api/stock-officer-access/toggle-pause', _fetchEndpoint: '/api/stock-officer-access/granted', _setter: setGrantedStockOfficers, _originalData: grantedStockOfficers })),
      ...grantedDistributeOfficers.map(u => ({ ...u, _section: 'Distribute Officer', _toggleEndpoint: '/api/distribute-officer-access/toggle-pause', _fetchEndpoint: '/api/distribute-officer-access/granted', _setter: setGrantedDistributeOfficers, _originalData: grantedDistributeOfficers })),
      ...grantedAssistants.map(u => ({ ...u, _section: `Assistant - ${u.assistantType}`, _toggleEndpoint: '/api/assistant-access/toggle-pause', _fetchEndpoint: '/api/assistant-access/granted', _setter: setGrantedAssistants, _originalData: grantedAssistants })),
      ...grantedLetters.map(u => ({ ...u, name: u.username, _section: `Letters Staff - ${u.role}`, _toggleEndpoint: `/api/letters/toggle-pause`, _fetchEndpoint: '/api/letters/granted', _setter: setGrantedLetters, _originalData: grantedLetters })),
      ...grantedAccounts.map(u => ({ ...u, _section: 'Accounts Officer', _toggleEndpoint: '/api/accounts-access/toggle-pause', _fetchEndpoint: '/api/accounts-access/granted', _setter: setGrantedAccounts, _originalData: grantedAccounts })),
      ...grantedStockReceived.map(u => ({ ...u, _section: 'Stock Received', _toggleEndpoint: '/api/stock-received-access/toggle-pause', _fetchEndpoint: '/api/stock-received-access/granted', _setter: setGrantedStockReceived, _originalData: grantedStockReceived }))
    ];

    combinedData.sort((a, b) => {
      const secA = a._section || '';
      const secB = b._section || '';
      if (secA !== secB) {
        const sectionOrder = {
          'Admission Admin': 1,
          'Billing Staff': 2,
          'Stock Officer': 3,
          'Stock Received': 3.5,
          'Distribute Officer': 4,
          'Assistant': 5,
          'Letters Staff': 6,
          'Accounts Officer': 7
        };
        const getWeight = (sec) => {
          for (let key in sectionOrder) {
            if (sec.startsWith(key)) return sectionOrder[key];
          }
          return 99;
        };
        return getWeight(secA) - getWeight(secB);
      }
      return (a.name || '').localeCompare(b.name || '');
    });

    if (combinedData.length === 0) {
      return (
        <div className="empty-state">
          <UserCheck size={48} className="empty-icon" />
          <h3>No Granted Users</h3>
          <p>There are no users with granted access yet.</p>
        </div>
      );
    }

    return (
      <table className="official-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Section</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {applyFilter(combinedData).map(item => (
            <tr key={`${item._section}-${item.id}`}>
              <td><strong>{item.name}</strong></td>
              <td><span className="badge" style={{backgroundColor: '#e2e8f0', padding: '0.25rem 0.5rem', borderRadius: '0.25rem', color: '#1e293b', fontWeight: '500'}}>{item._section}</span></td>
              <td>{item.email}</td>
              <td>{item.phone || item.phoneNumber || 'N/A'}</td>
              <td>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span className={`status-badge ${item.status === 'PAUSED' ? 'reject' : 'approve'}`} style={{color: item.status === 'PAUSED' ? '#ef4444' : '#10b981', backgroundColor: item.status === 'PAUSED' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)'}}>
                    {item.status === 'PAUSED' ? <X size={14} /> : <Check size={14} />} {item.status}
                  </span>
                  {item._section === 'Admission Admin' && (
                    <span className={`status-badge ${item.patientIdEditEnabled ? 'approve' : 'reject'}`} style={{color: item.patientIdEditEnabled ? '#10b981' : '#3b82f6', backgroundColor: item.patientIdEditEnabled ? 'rgba(16, 185, 129, 0.1)' : 'rgba(59, 130, 246, 0.1)', fontSize: '0.75rem', padding: '0.15rem 0.4rem', border: item.patientIdEditEnabled ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(59, 130, 246, 0.2)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem'}}>
                      {item.patientIdEditEnabled ? <Unlock size={12} /> : <Lock size={12} />} ID Edit: {item.patientIdEditEnabled ? 'ALLOWED' : 'LOCKED'}
                    </span>
                  )}
                </div>
              </td>
              <td className="action-cell">
                {item._section === 'Admission Admin' && (
                  <button 
                    className={`btn-action ${item.patientIdEditEnabled ? 'reject' : 'approve'}`} 
                    onClick={() => handleTogglePatientIdEdit(item.id, item._setter)}
                    style={{
                      marginRight: '0.5rem',
                      borderColor: item.patientIdEditEnabled ? '#ef4444' : '#3b82f6',
                      color: 'white',
                      backgroundColor: item.patientIdEditEnabled ? '#ef4444' : '#3b82f6',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem'
                    }}
                    title={item.patientIdEditEnabled ? 'Revoke Patient ID Edit Access' : 'Grant Patient ID Edit Access'}
                  >
                    {item.patientIdEditEnabled ? <Lock size={16} /> : <Unlock size={16} />}
                    {item.patientIdEditEnabled ? 'Revoke ID Edit' : 'Grant ID Edit'}
                  </button>
                )}
                {item._section === 'Billing Staff' && (
                  <>
                    <button 
                      className={`btn-action ${item.pendingBillsAccess ? 'reject' : 'approve'}`} 
                      onClick={() => handleTogglePendingBillsAccess(item.id, item._setter)}
                      style={{
                        marginRight: '0.5rem',
                        borderColor: item.pendingBillsAccess ? '#ef4444' : '#3b82f6',
                        color: 'white',
                        backgroundColor: item.pendingBillsAccess ? '#ef4444' : '#3b82f6',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}
                      title={item.pendingBillsAccess ? 'Revoke Access to Pending section' : 'Grant Access to Pending section'}
                    >
                      {item.pendingBillsAccess ? <Lock size={16} /> : <Unlock size={16} />}
                      {item.pendingBillsAccess ? 'Revoke Pending' : 'Grant Pending'}
                    </button>
                    <button 
                      className={`btn-action ${item.bulkUploadAccess ? 'reject' : 'approve'}`} 
                      onClick={() => handleToggleBulkUploadAccess(item.id, item._setter)}
                      style={{
                        marginRight: '0.5rem',
                        borderColor: item.bulkUploadAccess ? '#ef4444' : '#10b981',
                        color: 'white',
                        backgroundColor: item.bulkUploadAccess ? '#ef4444' : '#10b981',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}
                      title={item.bulkUploadAccess ? 'Revoke Access to Bulk Upload' : 'Grant Access to Bulk Upload'}
                    >
                      {item.bulkUploadAccess ? <Lock size={16} /> : <Unlock size={16} />}
                      {item.bulkUploadAccess ? 'Revoke Bulk' : 'Grant Bulk'}
                    </button>
                  </>
                )}
                <button 
                  className={`btn-action ${item.status === 'PAUSED' ? 'approve' : 'reject'}`} 
                  onClick={() => handleTogglePauseGeneric(item.id, item._toggleEndpoint, item._fetchEndpoint, item._setter)}
                  title={item.status === 'PAUSED' ? 'Resume Access' : 'Pause Access'}
                >
                  {item.status === 'PAUSED' ? <Check size={18} /> : <Clock size={18} />} {item.status === 'PAUSED' ? 'Resume' : 'Pause'}
                </button>
                <button 
                  className="btn-action reject" 
                  onClick={() => handleRemoveGrantedGeneric(item.id, item._toggleEndpoint.replace('toggle-pause', 'remove'), item._fetchEndpoint, item._setter, item._originalData)}
                  title="Completely Remove Access"
                >
                  <X size={18} /> Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="official-dashboard-wrapper">
      <nav className="official-navbar">
        <div className="navbar-brand">
          <ShieldCheck size={24} className="brand-icon" />
          <span>Higher Official Dashboard</span>
        </div>
        <button onClick={handleLogout} className="btn-logout">
          <LogOut size={18} /> Logout
        </button>
      </nav>

      <main className="dashboard-content">
        <div className="page-header">
          <h1>Pending Approvals</h1>
          <p>Review and authorize new accounts</p>
        </div>

        {error && <div className="error-alert">{error}</div>}

        <div className="tabs-container" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <button 
            className={`btn ${activeTab === 'admins' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('admins')}
          >
            Admission Admins ({pendingAdmins.length})
          </button>
          <button 
            className={`btn ${activeTab === 'billing' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('billing')}
          >
            Billing Staff ({pendingBillAccesses.length})
          </button>
          <button 
            className={`btn ${activeTab === 'stock' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('stock')}
          >
            Stock Officers ({pendingStockOfficers.length})
          </button>
          <button 
            className={`btn ${activeTab === 'stockReceived' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('stockReceived')}
          >
            Stock Received ({pendingStockReceived.length})
          </button>
          <button 
            className={`btn ${activeTab === 'assistant' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('assistant')}
          >
            Assistants ({pendingAssistants.length})
          </button>
          <button 
            className={`btn ${activeTab === 'letters' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('letters')}
          >
            Letters Staff ({pendingLetters.length})
          </button>
          <button 
            className={`btn ${activeTab === 'accounts' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('accounts')}
          >
            Accounts ({pendingAccounts.length})
          </button>
          <button 
            className={`btn ${activeTab === 'pending_bills_access' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('pending_bills_access')}
            style={{ borderColor: '#3b82f6', color: activeTab === 'pending_bills_access' ? '#fff' : '#3b82f6', backgroundColor: activeTab === 'pending_bills_access' ? '#3b82f6' : 'transparent' }}
          >
            Pending Bills Access ({grantedBillAccesses.length})
          </button>
          <button 
            className={`btn ${activeTab === 'granted' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('granted')}
            style={{ marginLeft: 'auto', backgroundColor: activeTab === 'granted' ? '#10b981' : 'transparent', color: activeTab === 'granted' ? '#fff' : '#10b981', borderColor: '#10b981' }}
          >
            Granted ({grantedAdmins.length + grantedBillAccesses.length + grantedStockOfficers.length + grantedDistributeOfficers.length + grantedAssistants.length + grantedLetters.length + grantedAccounts.length + grantedStockReceived.length})
          </button>
        </div>

        <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.5rem', marginBottom: '1rem', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', maxWidth: '700px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
              Advanced Filters
            </h3>
          </div>

          {filters.map((filter, index) => (
            <div key={index} style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder={`Search by ${filter.column}...`}
                value={filter.value}
                onChange={(e) => updateFilter(index, 'value', e.target.value)}
                style={{ flexGrow: 1, padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', minWidth: '150px' }}
              />
              <select
                value={filter.column}
                onChange={(e) => updateFilter(index, 'column', e.target.value)}
                style={{ padding: '0.5rem 0.75rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', fontSize: '0.88rem', backgroundColor: 'white', minWidth: '150px' }}
              >
                <option value="All Columns">All Columns</option>
                {FILTER_COLUMNS.map(col => (
                  <option key={col} value={col}>{col}</option>
                ))}
              </select>
              {filters.length > 1 && (
                <button
                  onClick={() => removeFilter(index)}
                  style={{ padding: '0.75rem', borderRadius: '0.5rem', border: 'none', backgroundColor: '#fee2e2', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                  title="Remove Filter"
                >
                  X
                </button>
              )}
            </div>
          ))}
          <div>
            <button
              onClick={addFilter}
              style={{ padding: '0.5rem 1rem', borderRadius: '0.5rem', border: '1px dashed #2563eb', backgroundColor: 'transparent', color: '#2563eb', cursor: 'pointer', fontWeight: '500', fontSize: '0.9rem' }}
            >
              + Add Filter
            </button>
          </div>
        </div>

        <div className="table-container glass-panel-dark">
          {loading ? (
            <div className="loading-state">Loading pending requests...</div>
          ) : (
            activeTab === 'admins' 
              ? renderTable(pendingAdmins, handleApproveAdmin, handleRejectAdmin)
              : activeTab === 'billing'
              ? renderTable(pendingBillAccesses, handleApproveBillAccess, handleRejectBillAccess)
              : activeTab === 'stock'
              ? renderTable(pendingStockOfficers, handleApproveStockOfficer, handleRejectStockOfficer, 'officerType', 'Officer Type')
              : activeTab === 'stockReceived'
              ? renderTable(pendingStockReceived, handleApproveStockReceived, handleRejectStockReceived)
              : activeTab === 'distribute'
              ? renderTable(pendingDistributeOfficers, handleApproveDistributeOfficer, handleRejectDistributeOfficer)
              : activeTab === 'assistant'
              ? renderTable(pendingAssistants, handleApproveAssistant, handleRejectAssistant, 'assistantType', 'Assistant Level')
              : activeTab === 'letters'
              ? renderTable(pendingLetters.map(l => ({...l, name: l.username})), handleApproveLetters, handleRejectLetters, 'role', 'Letters Role')
              : activeTab === 'accounts'
              ? renderTable(pendingAccounts, handleApproveAccounts, handleRejectAccounts)
              : activeTab === 'pending_bills_access'
              ? renderPendingBillsAccessTable()
              : activeTab === 'granted'
              ? renderGrantedSection()
              : null
          )}
        </div>
      </main>
    </div>
  );
};

export default OfficialDashboard;
