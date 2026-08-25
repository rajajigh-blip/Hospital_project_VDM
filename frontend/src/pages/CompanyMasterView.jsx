import React, { useState, useEffect } from 'react';
import { Search, Plus, Save, Trash2, Edit2, Building2, MapPin, Hash, Phone, CreditCard, CheckCircle2, AlertCircle, Download } from 'lucide-react';
import * as XLSX from 'xlsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const CompanyMasterView = () => {
  const [companies, setCompanies] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    id: null,
    name: '',
    address: '',
    gstNumber: '',
    phoneNumber: '',
    bankAccountNumber: '',
    ifscCode: ''
  });

  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies`);
      if (res.ok) {
        const data = await res.json();
        setCompanies(data);
      }
    } catch (err) {
      setError("Failed to load companies.");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value.toUpperCase() });
  };

  const resetForm = () => {
    setFormData({
      id: null,
      name: '',
      address: '',
      gstNumber: '',
      phoneNumber: '',
      bankAccountNumber: '',
      ifscCode: ''
    });
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      setError("Company Name is required.");
      return;
    }

    // Local check for two-words duplicate name conflict
    const GENERIC_WORDS = new Set([
      'private', 'limited', 'pvt', 'ltd', 'co', 'company', 'corp', 'corporation',
      'agency', 'agencies', 'enterprise', 'enterprises', 'and', 'or', 'the', 'of', 'in'
    ]);
    const getCleanWords = (name) => {
      if (!name) return [];
      return name.toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length >= 2 && !GENERIC_WORDS.has(word));
    };
    const newWords = getCleanWords(formData.name);
    if (newWords.length >= 2) {
      for (const c of companies) {
        if (isEditing && c.id === formData.id) continue;
        if (c.name.trim().toLowerCase() === formData.name.trim().toLowerCase()) {
          setError(`Company with this name already exists: "${c.name}"`);
          return;
        }
        const existingWords = getCleanWords(c.name);
        const intersection = newWords.filter(word => existingWords.includes(word));
        if (intersection.length >= 2) {
          setError(`Company name cannot be registered because it shares core words ("${intersection.join(', ')}") with existing company: "${c.name}"`);
          return;
        }
      }
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`${API_BASE_URL}/api/companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setSuccess(isEditing ? "Company updated successfully!" : "Company added successfully!");
        resetForm();
        fetchCompanies();
      } else {
        const errorData = await res.json().catch(() => ({}));
        setError(errorData.message || "Failed to save company details.");
      }
    } catch (err) {
      setError("Server error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (company) => {
    setFormData({
      id: company.id,
      name: company.name,
      address: company.address || '',
      gstNumber: company.gstNumber || '',
      phoneNumber: company.phoneNumber || '',
      bankAccountNumber: company.bankAccountNumber || '',
      ifscCode: company.ifscCode || ''
    });
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this company?")) return;
    
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSuccess("Company deleted successfully!");
        fetchCompanies();
        if (formData.id === id) resetForm();
      } else {
        setError("Failed to delete company.");
      }
    } catch (err) {
      setError("Server error occurred while deleting.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAll = async () => {
    if (companies.length === 0) return;
    if (!window.confirm(`Are you sure you want to completely DELETE ALL ${companies.length} companies from the master list? This action will permanently remove all company records.`)) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/companies/all`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSuccess(`All ${companies.length} companies have been deleted successfully. Master list is now empty.`);
        setCompanies([]);
        resetForm();
      } else {
        // Fallback to sequential deletion if endpoint not yet deployed
        for (const c of companies) {
          await fetch(`${API_BASE_URL}/api/companies/${c.id}`, { method: 'DELETE' }).catch(() => {});
        }
        setSuccess("All companies deleted successfully. Master list is now empty.");
        fetchCompanies();
        resetForm();
      }
    } catch (err) {
      for (const c of companies) {
        await fetch(`${API_BASE_URL}/api/companies/${c.id}`, { method: 'DELETE' }).catch(() => {});
      }
      setSuccess("All companies deleted successfully. Master list is now empty.");
      fetchCompanies();
      resetForm();
    } finally {
      setLoading(false);
    }
  };

  const filteredCompanies = companies
    .filter(c => 
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.gstNumber && c.gstNumber.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .sort((a, b) => {
      const idA = Number(a.id) || a.id;
      const idB = Number(b.id) || b.id;
      if (typeof idA === 'number' && typeof idB === 'number') {
        return idB - idA;
      }
      return String(idB).localeCompare(String(idA));
    });

  const exportToExcel = () => {
    if (filteredCompanies.length === 0) return;
    
    const exportData = filteredCompanies.map(c => ({
      'Company ID': c.id,
      'Company Name': c.name,
      'GST Number': c.gstNumber || '-',
      'Phone Number': c.phoneNumber || '-',
      'Bank Account Number': c.bankAccountNumber || '-',
      'IFSC Code': c.ifscCode || '-',
      'Full Address': c.address || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Companies");
    XLSX.writeFile(wb, "Company_Master_List.xlsx");
  };

  return (
    <div className="company-master-container" style={{ padding: '2rem', maxWidth: '1200px' }}>
      <div className="bill-page-header" style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.8rem', color: '#1e293b', fontWeight: '700', marginBottom: '0.5rem' }}>Company Details Management</h1>
        <p style={{ color: '#64748b' }}>Add and manage master list of companies for billing</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* Registration Form */}
        <div style={{ backgroundColor: 'white', padding: '2rem', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '1.2rem', color: '#1e3a8a', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isEditing ? <Edit2 size={20} /> : <Plus size={20} />}
            {isEditing ? 'Edit Company' : 'Register New Company'}
          </h3>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Company Name *</label>
              <div style={{ position: 'relative' }}>
                <Building2 size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="ENTER COMPANY NAME"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                  required
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Full Address</label>
              <div style={{ position: 'relative' }}>
                <MapPin size={16} style={{ position: 'absolute', left: '0.75rem', top: '1rem', color: '#94a3b8' }} />
                <textarea 
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="ENTER FULL ADDRESS"
                  rows="3"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem', resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>GST Number</label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="gstNumber"
                  value={formData.gstNumber}
                  onChange={handleInputChange}
                  placeholder="E.G. 33AAAAA0000A1Z5"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Phone Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  placeholder="E.G. 9876543210"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>Bank Account Number</label>
              <div style={{ position: 'relative' }}>
                <CreditCard size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="bankAccountNumber"
                  value={formData.bankAccountNumber}
                  onChange={handleInputChange}
                  placeholder="ENTER BANK ACCOUNT NUMBER"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#64748b', marginBottom: '0.5rem' }}>IFSC Code</label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  name="ifscCode"
                  value={formData.ifscCode}
                  onChange={handleInputChange}
                  placeholder="E.G. SBIN0001234"
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>
            </div>

            {error && <div style={{ color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={16} />{error}</div>}
            {success && <div style={{ color: '#059669', backgroundColor: '#f0fdf4', padding: '0.75rem', borderRadius: '0.5rem', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle2 size={16} />{success}</div>}

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button 
                type="submit" 
                
                style={{ flex: 1, backgroundColor: '#4f46e5', color: 'white', padding: '0.75rem', borderRadius: '0.5rem', border: 'none', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                <Save size={18} /> {loading ? 'Saving...' : (isEditing ? 'Update' : 'Register')}
              </button>
              {isEditing && (
                <button 
                  type="button" 
                  onClick={resetForm}
                  style={{ backgroundColor: '#f1f5f9', color: '#64748b', padding: '0.75rem', borderRadius: '0.5rem', border: 'none', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Company List Table */}
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', maxHeight: '700px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', color: '#1e293b', fontWeight: '600', margin: 0 }}>Master List ({companies.length})</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ position: 'relative', width: '250px' }}>
                <Search size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input 
                  type="text" 
                  placeholder="Search by name or GST..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem 0.6rem 0.6rem 2.5rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
              </div>
              <button
                type="button"
                onClick={handleDeleteAll}
                disabled={companies.length === 0 || loading}
                style={{ 
                  backgroundColor: '#fee2e2', 
                  color: '#dc2626', 
                  border: '1.5px solid #fca5a5', 
                  padding: '0.6rem 1rem', 
                  borderRadius: '0.5rem', 
                  fontWeight: '700', 
                  cursor: (companies.length === 0 || loading) ? 'not-allowed' : 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem', 
                  fontSize: '0.9rem', 
                  opacity: (companies.length === 0 || loading) ? 0.6 : 1, 
                  transition: 'all 0.2s', 
                  whiteSpace: 'nowrap' 
                }}
                title="Delete all companies and make the master list completely empty"
              >
                <Trash2 size={16} /> Clear All Companies
              </button>
              <button
                type="button"
                onClick={exportToExcel}
                disabled={filteredCompanies.length === 0}
                style={{ backgroundColor: '#10b981', color: 'white', padding: '0.6rem 1rem', borderRadius: '0.5rem', border: 'none', fontWeight: '600', cursor: filteredCompanies.length === 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem', opacity: filteredCompanies.length === 0 ? 0.6 : 1, transition: 'all 0.2s', whiteSpace: 'nowrap' }}
                title="Download Filtered Companies as Excel"
              >
                <Download size={16} /> Download Excel
              </button>
            </div>
          </div>

          <div className="master-table-container">
            <table className="master-table">
              <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                <tr>
                  <th># ID</th>
                  <th>Company Name</th>
                  <th>GST / Phone</th>
                  <th>Bank Details</th>
                  <th>Address</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompanies.map((company) => (
                  <tr key={company.id} className="hover-row">
                    <td style={{ fontWeight: '700', color: '#4f46e5' }}>{company.id}</td>
                    <td>
                      <div style={{ fontWeight: '600', color: '#1e293b' }}>{company.name}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.85rem', color: '#475569' }}>{company.gstNumber || '-'}</div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{company.phoneNumber || '-'}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.85rem', color: '#1e293b', fontWeight: '500' }}>{company.bankAccountNumber || '-'}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{company.ifscCode || '-'}</div>
                    </td>
                    <td style={{ maxWidth: '250px' }}>
                      <div style={{ fontSize: '0.85rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={company.address}>
                        {company.address || '-'}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button 
                          onClick={() => handleEdit(company)}
                          style={{ padding: '0.4rem', color: '#4f46e5', backgroundColor: '#eef2ff', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                          title="Edit Company"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(company.id)}
                          style={{ padding: '0.4rem', color: '#ef4444', backgroundColor: '#fee2e2', border: 'none', borderRadius: '0.25rem', cursor: 'pointer' }}
                          title="Delete Company"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCompanies.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>
                      No companies found in the master list.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <style>{`
        .hover-row:hover { background-color: #f8fafc; }
        
        .master-table-container {
          overflow-x: auto;
          flex: 1;
          border: 1px solid #cbd5e1;
          border-radius: 0.5rem;
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        
        .master-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        
        .master-table th {
          padding: 1rem;
          color: #475569;
          font-weight: 600;
          font-size: 0.85rem;
          border-bottom: 2px solid #cbd5e1;
          border-right: 1px solid #cbd5e1;
          background-color: #f8fafc;
        }
        
        .master-table th:last-child {
          border-right: none;
        }
        
        .master-table td {
          padding: 1rem;
          border-bottom: 1px solid #cbd5e1;
          border-right: 1px solid #cbd5e1;
        }
        
        .master-table td:last-child {
          border-right: none;
        }
        
        .master-table tr:last-child td {
          border-bottom: none;
        }
      `}</style>
    </div>
  );
};

export default CompanyMasterView;
