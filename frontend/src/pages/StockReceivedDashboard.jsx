import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Home, ClipboardList, ShoppingCart, PackageOpen, Database, 
  BarChart2, AlertTriangle, Search, Settings, LogOut, Plus, Save, Edit, Trash2,
  FileText, Download
} from 'lucide-react';
import * as XLSX from 'xlsx';

// Use unified CSS or custom css (will create StockReceivedDashboard.css if needed, for now reusing unified styles)
import './UnifiedDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const StockReceivedDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [items, setItems] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Item Master Form State
  const [itemForm, setItemForm] = useState({
    id: null, itemName: '', category: '', unit: '', stockBoxNo: '', registerPageNo: '', minimumStock: 0, status: 'Active'
  });

  // Transaction Forms State
  const [purchaseForm, setPurchaseForm] = useState({
    stockItem: { id: '' }, transactionDate: new Date().toISOString().split('T')[0],
    supplier: '', invoiceNo: '', invoiceDate: new Date().toISOString().split('T')[0], quantity: 1, rate: 0.0, amount: 0.0, billUploadUrl: ''
  });

  const [issueForm, setIssueForm] = useState({
    stockItem: { id: '' }, transactionDate: new Date().toISOString().split('T')[0],
    departmentOrWard: '', receiverName: '', quantity: 1, remarks: '', signatureUrl: '', letterAttachmentUrl: ''
  });

  // Ledger State
  const [selectedItemId, setSelectedItemId] = useState('');
  const [ledgerData, setLedgerData] = useState(null);

  // Reports State
  const [reportsData, setReportsData] = useState([]);

  const getToken = () => localStorage.getItem('jwtToken');

  useEffect(() => {
    fetchItems();
    fetchCompanies();
  }, []);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchConsolidatedReport();
    }
  }, [activeTab]);

  const fetchCompanies = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/companies`, {
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });
      if (response.ok) {
        setCompanies(await response.json());
      }
    } catch (err) {
      console.error("Error fetching companies", err);
    }
  };

  const fetchItems = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-items`, {
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });
      if (response.ok) {
        const data = await response.json();
        setItems(data);
      }
    } catch (err) {
      console.error("Error fetching items", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('stockReceivedName');
    navigate('/stock-received-login');
  };

  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (e, setter, field) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${getToken()}` },
        body: formData
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setter(prev => ({ ...prev, [field]: data.url }));
          alert("கோப்பு வெற்றிகரமாக பதிவேற்றப்பட்டது! (File uploaded successfully!)");
        } else {
          alert("Upload failed: " + data.message);
        }
      } else {
        alert("Upload failed with status: " + response.status);
      }
    } catch (err) {
      alert("Error uploading file.");
    } finally {
      setUploading(false);
    }
  };

  const getSimilarity = (s1, s2) => {
    let longer = s1.toLowerCase().replace(/\s+/g, ' ');
    let shorter = s2.toLowerCase().replace(/\s+/g, ' ');
    if (s1.length < s2.length) { longer = s2.toLowerCase().replace(/\s+/g, ' '); shorter = s1.toLowerCase().replace(/\s+/g, ' '); }
    let longerLength = longer.length;
    if (longerLength === 0) return 1.0;
    let costs = new Array();
    for (let i = 0; i <= longer.length; i++) {
      let lastValue = i;
      for (let j = 0; j <= shorter.length; j++) {
        if (i === 0) costs[j] = j;
        else {
          if (j > 0) {
            let newValue = costs[j - 1];
            if (longer.charAt(i - 1) !== shorter.charAt(j - 1)) {
              newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
            }
            costs[j - 1] = lastValue;
            lastValue = newValue;
          }
        }
      }
      if (i > 0) costs[shorter.length] = lastValue;
    }
    return (longerLength - costs[shorter.length]) / parseFloat(longerLength);
  };

  const handleItemNameBlur = () => {
    const enteredName = (itemForm.itemName || '').trim();
    if (!enteredName || enteredName.length < 3) return;

    let bestMatch = '';
    let highestSim = 0;
    let isExactMatch = false;

    for (let item of items) {
      if (item.id === itemForm.id) continue;
      if (!item.itemName) continue;
      
      const existingName = item.itemName.trim();
      if (existingName.toUpperCase() === enteredName.toUpperCase() || existingName.replace(/\s+/g, '').toUpperCase() === enteredName.replace(/\s+/g, '').toUpperCase()) {
        isExactMatch = true;
        break;
      }
      
      let sim = getSimilarity(existingName, enteredName);
      if (sim > highestSim && sim >= 0.75) {
        highestSim = sim;
        bestMatch = existingName;
      }
    }

    if (isExactMatch) {
       alert(`எச்சரிக்கை: நீங்கள் பதிவு செய்யும் '${enteredName.toUpperCase()}' என்ற பொருள் ஏற்கனவே பட்டியலில் உள்ளது!`);
       return;
    }

    if (bestMatch !== '') {
      const confirmChange = window.confirm(`Spelling Correction (எழுத்துப்பிழை திருத்தம்):\n\nநீங்கள் '${enteredName}' என்று டைப் செய்துள்ளீர்கள். சரியான வார்த்தை '${bestMatch.toUpperCase()}' என்பதா? \n\nஇதனை மாற்றம் செய்யலாமா?\n- மாற்றம் செய்ய: 'OK' அழுத்தவும்.\n- வேண்டாம் (NO CHANGES): 'Cancel' அழுத்தவும்.`);
      if (confirmChange) {
        setItemForm(prev => ({...prev, itemName: bestMatch.toUpperCase()}));
      }
    }
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();

    // Duplicate Check
    const normalizedNewName = (itemForm.itemName || '').trim().toLowerCase();
    const newBoxNo = (itemForm.stockBoxNo || '').trim().toUpperCase();
    const newPageNo = (itemForm.registerPageNo || '').trim().toUpperCase();
    let exactMatch = false;

    for (let item of items) {
      if (item.id === itemForm.id) continue;
      
      // Check if Box No and Page No combination already exists
      const existingBoxNo = (item.stockBoxNo || '').trim().toUpperCase();
      const existingPageNo = (item.registerPageNo || '').trim().toUpperCase();
      if (existingBoxNo === newBoxNo && existingPageNo === newPageNo && newBoxNo !== '' && newPageNo !== '') {
        alert(`எச்சரிக்கை: நீங்கள் கொடுத்துள்ள Box No: ${newBoxNo} மற்றும் Page No: ${newPageNo} ஏற்கனவே '${item.itemName}' என்ற பொருளுக்கு ஒதுக்கப்பட்டுள்ளது.\n\nஒரே பாக்ஸ் மற்றும் பக்க எண்ணில் இரண்டு வெவ்வேறு பொருட்களைப் பதிவு செய்ய முடியாது. தயவுசெய்து வேறு பக்க எண்ணைக் கொடுக்கவும்.`);
        return;
      }

      if (!item.itemName) continue; // Skip null names
      
      const existingName = item.itemName.trim().toLowerCase();
      
      if (existingName === normalizedNewName || existingName.replace(/\s+/g, '') === normalizedNewName.replace(/\s+/g, '')) {
        exactMatch = true;
        break;
      }
    }

    if (exactMatch) {
      alert("இந்த Item Name ஏற்கனவே உள்ளது! (Exact Duplicate Entry)");
      return;
    }

    const isUpdate = itemForm.id !== null;
    const url = isUpdate ? `${API_BASE_URL}/api/stock-items/${itemForm.id}` : `${API_BASE_URL}/api/stock-items`;
    const method = isUpdate ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
        body: JSON.stringify(itemForm)
      });
      if (response.ok) {
        fetchItems();
        setItemForm({ id: null, itemName: '', category: '', unit: '', stockBoxNo: '', registerPageNo: '', minimumStock: 0, status: 'Active' });
        alert(isUpdate ? "Item updated successfully!" : "Item created successfully!");
      } else {
        const errText = await response.text();
        alert("Server Error! Failed to save item. Status: " + response.status + ". Error: " + errText);
      }
    } catch (err) {
      alert("Failed to save item. Network or script error.");
      console.error(err);
    }
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    if (!purchaseForm.stockItem.id) { alert("Please select an item."); return; }
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-transactions/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
        body: JSON.stringify(purchaseForm)
      });
      if (response.ok) {
        alert("Purchase entry recorded!");
        const currentItemId = purchaseForm.stockItem.id;
        setPurchaseForm({ ...purchaseForm, supplier: '', invoiceNo: '', invoiceDate: new Date().toISOString().split('T')[0], quantity: 1, rate: 0, amount: 0, billUploadUrl: '' });
        if (currentItemId) fetchLedgerSilently(currentItemId);
      } else {
        const text = await response.text();
        alert("Failed to save: " + response.status + " - " + text);
      }
    } catch (err) { alert("Failed to save purchase entry. Network error."); }
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    if (!issueForm.stockItem.id) { alert("Please select an item."); return; }
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-transactions/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
        body: JSON.stringify(issueForm)
      });
      if (response.ok) {
        alert("Issue entry recorded!");
        const currentItemId = issueForm.stockItem.id;
        setIssueForm({ ...issueForm, departmentOrWard: '', receiverName: '', quantity: 1, remarks: '', signatureUrl: '', letterAttachmentUrl: '' });
        if (currentItemId) fetchLedgerSilently(currentItemId);
      } else {
        const text = await response.text();
        alert("Failed to save: " + response.status + " - " + text);
      }
    } catch (err) { alert("Failed to save issue entry. Network error."); }
  };

  const loadLedger = async (itemId) => {
    await fetchLedgerSilently(itemId);
    setActiveTab('ledger_view');
  };

  const fetchLedgerSilently = async (itemId) => {
    if (!itemId) {
      setLedgerData(null);
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-transactions/ledger/${itemId}`, {
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });
      if (response.ok) {
        const data = await response.json();
        setLedgerData(data);
      } else {
        setLedgerData(null);
      }
    } catch (err) {
      console.error(err);
      setLedgerData(null);
    }
  };

  const fetchConsolidatedReport = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/stock-transactions/reports/consolidated`, {
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });
      if (response.ok) {
        const data = await response.json();
        setReportsData(data);
      }
    } catch (err) {
      console.error("Failed to fetch reports:", err);
    }
  };

  const exportReportExcel = () => {
    if (reportsData.length === 0) return;
    const ws_data = [
      ["S.No.", "Item Name", "Category", "Stock Box No.", "Register Page No.", "Min Stock", "Total Received", "Total Issued", "Balance", "Unit"]
    ];
    reportsData.forEach((row, i) => {
      ws_data.push([
        i + 1, row.itemName, row.category, row.stockBoxNo, row.registerPageNo, row.minimumStock,
        row.receivedQty, row.issuedQty, row.balance, row.unit
      ]);
    });
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Consolidated_Report");
    XLSX.writeFile(wb, "Consolidated_Stock_Report.xlsx");
  };

  const exportLedgerExcel = () => {
    if (!ledgerData) return;
    const headers = ['S.No.', 'Date', 'Transaction', 'Supplier / Department', 'Invoice No.', 'Invoice Date', 'Qty Received', 'Qty Issued', 'Balance', 'Remarks'];
    const rows = ledgerData.ledger.map((row, index) => [
      index + 1,
      row.date,
      row.transactionType === 'RECEIVED' ? 'Received' : 'Issued',
      row.supplierOrDept,
      row.invoiceNo,
      row.invoiceDate || '-',
      row.receivedQty || '-',
      row.issuedQty || '-',
      row.balance,
      row.remarks || '-'
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ledger");
    XLSX.writeFile(workbook, `Stock_Ledger_${ledgerData.item.itemName}.xlsx`);
  };

  const renderLedgerTable = () => {
    if (!ledgerData) return null;
    return (
      <div className="print-section" style={{ backgroundColor: 'white', padding: '1rem', border: '1px solid #e2e8f0', borderRadius: '8px', marginTop: '2rem', overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.85rem' }}>
          <thead style={{ borderBottom: '2px solid #e2e8f0' }}>
            <tr>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Date</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Item Name</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Supplier / Department</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Invoice No.</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Invoice Date</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Qty Received</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Qty Issued</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Balance</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Unit</th>
              <th style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {ledgerData.ledger.map((row, index) => (
              <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.date}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{ledgerData.item.itemName}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.supplierOrDept}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.invoiceNo !== '-' ? row.invoiceNo : '-'}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.invoiceDate !== '-' ? row.invoiceDate : '-'}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.receivedQty > 0 ? row.receivedQty : '-'}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.issuedQty > 0 ? row.issuedQty : '-'}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.balance}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{ledgerData.item.unit}</td>
                <td style={{ padding: '0.75rem 0.5rem' }}>{row.remarks || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderContent = () => {
    if (activeTab === 'dashboard') {
      return (
        <div className="tab-pane">
          <h2>Dashboard Overview</h2>
          <div className="stats-grid">
            <div className="stat-card">
              <h3>Total Items</h3>
              <p className="stat-value">{items.length}</p>
            </div>
          </div>
        </div>
      );
    } else if (activeTab === 'item_master') {
      return (
        <div className="tab-pane">
          <h2>ITEM MASTER</h2>
          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
            <div className="form-card" style={{ flex: '1', minWidth: '300px', padding: '1.5rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ color: '#16a34a', borderBottom: '2px solid #16a34a', paddingBottom: '0.5rem', marginBottom: '1rem' }}>ITEM MASTER (Form)</h3>
              <form onSubmit={handleItemSubmit}>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Category</label>
                  <input type="text" list="categoryOptions" className="form-control" value={itemForm.category} onChange={(e) => setItemForm({...itemForm, category: e.target.value.toUpperCase()})} required />
                  <datalist id="categoryOptions">
                    <option value="STATIONARY" />
                    <option value="PRINTING" />
                    <option value="LAB ITEMS" />
                    <option value="SURGICAL ITEMS" />
                    <option value="MEDICINES" />
                    <option value="CHEMICALS" />
                    <option value="X-RAY" />
                    <option value="LINEN" />
                    <option value="ELECTRONICS" />
                    <option value="FURNITURE" />
                    <option value="CLEANING" />
                    <option value="MISC" />
                    <option value="OTHERS" />
                  </datalist>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Item Name</label>
                  <input type="text" className="form-control" value={itemForm.itemName} onChange={(e) => setItemForm({...itemForm, itemName: e.target.value.toUpperCase()})} onBlur={handleItemNameBlur} required />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Unit</label>
                  <input type="text" list="unitOptions" className="form-control" value={itemForm.unit} onChange={(e) => setItemForm({...itemForm, unit: e.target.value.toUpperCase()})} required />
                  <datalist id="unitOptions">
                    <option value="NOS" />
                    <option value="BOTTLE" />
                    <option value="VIAL" />
                    <option value="RIM" />
                    <option value="PACKET" />
                    <option value="BOX" />
                    <option value="LITER" />
                    <option value="KG" />
                    <option value="GRAM" />
                    <option value="TABLET" />
                    <option value="CAPSULE" />
                    <option value="ROLL" />
                    <option value="SET" />
                    <option value="TUBE" />
                    <option value="PIECE" />
                    <option value="METER" />
                    <option value="DOZEN" />
                    <option value="PAD" />
                    <option value="BOOK" />
                  </datalist>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Stock Box No.</label>
                  <input type="text" className="form-control" value={itemForm.stockBoxNo} onChange={(e) => setItemForm({...itemForm, stockBoxNo: e.target.value.toUpperCase()})} required />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Register Page No.</label>
                  <input type="text" className="form-control" value={itemForm.registerPageNo} onChange={(e) => setItemForm({...itemForm, registerPageNo: e.target.value.toUpperCase()})} required />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label>Minimum Stock</label>
                  <input type="number" className="form-control" value={itemForm.minimumStock} onChange={(e) => setItemForm({...itemForm, minimumStock: parseInt(e.target.value)})} required />
                </div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <label>Status</label>
                  <select className="form-control" value={itemForm.status} onChange={(e) => setItemForm({...itemForm, status: e.target.value})}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setItemForm({ id: null, itemName: '', category: '', unit: '', stockBoxNo: '', registerPageNo: '', minimumStock: 0, status: 'Active' })}><Plus size={16}/> New</button>
                  <button type="submit" className="btn btn-primary"><Save size={16}/> {itemForm.id ? 'Update' : 'Save'}</button>
                </div>
              </form>
            </div>

            <div style={{ flex: '2', minWidth: '400px' }}>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Item Name</th>
                      <th>Category</th>
                      <th>Box No</th>
                      <th>Page No</th>
                      <th>Min Stock</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(item => (
                      <tr key={item.id}>
                        <td>{item.itemName}</td>
                        <td>{item.category}</td>
                        <td>{item.stockBoxNo}</td>
                        <td>{item.registerPageNo}</td>
                        <td>{item.minimumStock}</td>
                        <td><span className={`status-badge ${item.status === 'Active' ? 'status-active' : 'status-inactive'}`}>{item.status}</span></td>
                        <td>
                          <button className="btn btn-sm btn-outline" onClick={() => setItemForm(item)} style={{ marginRight: '0.5rem' }}>Edit</button>
                          <button className="btn btn-sm btn-primary" onClick={() => loadLedger(item.id)}>Open Register</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      );
    } else if (activeTab === 'purchase_entry') {
      return (
        <div className="tab-pane">
          <h2>PURCHASE ENTRY (Receive Stock)</h2>
          <div className="form-card" style={{ maxWidth: '600px', margin: '0 auto', padding: '2rem', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd' }}>
            <form onSubmit={handlePurchaseSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Select Item</label>
                  <select className="form-control" value={purchaseForm.stockItem.id} onChange={(e) => {
                    setPurchaseForm({...purchaseForm, stockItem: { id: e.target.value }});
                    fetchLedgerSilently(e.target.value);
                  }} required>
                    <option value="">-- Select Item --</option>
                    {items.map(i => <option key={i.id} value={i.id}>{i.itemName}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Date</label>
                  <input type="date" className="form-control" value={purchaseForm.transactionDate} onChange={(e) => setPurchaseForm({...purchaseForm, transactionDate: e.target.value})} required />
                </div>
              </div>
              <div className="form-group">
                <label>Supplier Name</label>
                <input type="text" list="supplierOptions" className="form-control" value={purchaseForm.supplier} onChange={(e) => setPurchaseForm({...purchaseForm, supplier: e.target.value})} required />
                <datalist id="supplierOptions">
                  {companies.map(c => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Invoice No.</label>
                  <input type="text" className="form-control" value={purchaseForm.invoiceNo} onChange={(e) => setPurchaseForm({...purchaseForm, invoiceNo: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Invoice Date</label>
                  <input type="date" className="form-control" value={purchaseForm.invoiceDate} onChange={(e) => setPurchaseForm({...purchaseForm, invoiceDate: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Quantity</label>
                  <input type="number" className="form-control" value={purchaseForm.quantity} onChange={(e) => setPurchaseForm({...purchaseForm, quantity: parseInt(e.target.value), amount: parseInt(e.target.value) * purchaseForm.rate})} required min="1" />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Rate</label>
                  <input type="number" step="0.01" className="form-control" value={purchaseForm.rate} onChange={(e) => setPurchaseForm({...purchaseForm, rate: parseFloat(e.target.value), amount: purchaseForm.quantity * parseFloat(e.target.value)})} required />
                </div>
                <div className="form-group">
                  <label>Total Amount</label>
                  <input type="number" className="form-control" value={purchaseForm.amount} readOnly style={{ backgroundColor: '#e2e8f0' }} />
                </div>
              </div>
              <div className="form-group">
                <label>Bill Upload (Optional)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="file" className="form-control" onChange={(e) => handleFileUpload(e, setPurchaseForm, 'billUploadUrl')} accept="image/*,.pdf" />
                  {uploading && <span style={{ color: '#2563eb', fontWeight: 'bold' }}>Uploading...</span>}
                  {purchaseForm.billUploadUrl && <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ Uploaded</span>}
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}><ShoppingCart size={18} /> Record Purchase</button>
            </form>
          </div>
          {renderLedgerTable()}
        </div>
      );
    } else if (activeTab === 'issue_entry') {
      return (
        <div className="tab-pane">
          <h2>ISSUE ENTRY (Distribute Stock)</h2>
          <div className="form-card" style={{ maxWidth: '600px', margin: '0 auto', padding: '2rem', backgroundColor: '#fff7ed', borderRadius: '8px', border: '1px solid #fed7aa' }}>
            <form onSubmit={handleIssueSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Select Item</label>
                  <select className="form-control" value={issueForm.stockItem.id} onChange={(e) => {
                    setIssueForm({...issueForm, stockItem: { id: e.target.value }});
                    fetchLedgerSilently(e.target.value);
                  }} required>
                    <option value="">-- Select Item --</option>
                    {items.map(i => <option key={i.id} value={i.id}>{i.itemName}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Issue Date</label>
                  <input type="date" className="form-control" value={issueForm.transactionDate} onChange={(e) => setIssueForm({...issueForm, transactionDate: e.target.value})} required />
                </div>
              </div>
              <div className="form-group">
                <label>Department / Ward</label>
                <input type="text" className="form-control" value={issueForm.departmentOrWard} onChange={(e) => setIssueForm({...issueForm, departmentOrWard: e.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Receiver Name</label>
                  <input type="text" className="form-control" value={issueForm.receiverName} onChange={(e) => setIssueForm({...issueForm, receiverName: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Quantity</label>
                  <input type="number" className="form-control" value={issueForm.quantity} onChange={(e) => setIssueForm({...issueForm, quantity: parseInt(e.target.value)})} required min="1" />
                </div>
              </div>
              <div className="form-group">
                <label>Remarks</label>
                <input type="text" className="form-control" value={issueForm.remarks} onChange={(e) => setIssueForm({...issueForm, remarks: e.target.value})} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Signature (Optional Image Upload)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input type="file" className="form-control" onChange={(e) => handleFileUpload(e, setIssueForm, 'signatureUrl')} accept="image/*" />
                    {uploading && <span style={{ color: '#2563eb', fontWeight: 'bold' }}>Uploading...</span>}
                    {issueForm.signatureUrl && <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ Uploaded</span>}
                  </div>
                </div>
                <div className="form-group">
                  <label>Letter Attachment (Optional PDF/Image)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input type="file" className="form-control" onChange={(e) => handleFileUpload(e, setIssueForm, 'letterAttachmentUrl')} accept="image/*,.pdf" />
                    {uploading && <span style={{ color: '#2563eb', fontWeight: 'bold' }}>Uploading...</span>}
                    {issueForm.letterAttachmentUrl && <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ Uploaded</span>}
                  </div>
                </div>
              </div>
              <button type="submit" className="btn btn-warning" style={{ width: '100%', backgroundColor: '#f97316', color: 'white' }}><PackageOpen size={18} /> Record Issue</button>
            </form>
          </div>
          {renderLedgerTable()}
        </div>
      );
    } else if (activeTab === 'ledger_view' && ledgerData) {
      let totalReceived = 0;
      let totalIssued = 0;
      ledgerData.ledger.forEach(r => { totalReceived += r.receivedQty; totalIssued += r.issuedQty; });
      return (
        <div className="tab-pane">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <button className="btn btn-outline" onClick={() => setActiveTab('item_master')}><ArrowLeft size={16} /> Back to Items</button>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-primary" onClick={exportLedgerExcel}><Download size={16} /> Export Excel</button>
              <button className="btn btn-primary" onClick={() => window.print()}><FileText size={16} /> Print</button>
            </div>
          </div>
          
          <div className="print-section" style={{ backgroundColor: 'white', padding: '2rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h2 style={{ textAlign: 'center', color: '#1e293b', marginBottom: '0.5rem' }}>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
            <h3 style={{ textAlign: 'center', color: '#16a34a', marginBottom: '2rem' }}>MISCELLANEOUS STOCK RECEIVED / ISSUE REGISTER</h3>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginBottom: '1rem' }}>
              <div>
                <p>Stock Box No. : {ledgerData.item.stockBoxNo}</p>
                <p>Item Name : {ledgerData.item.itemName}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p>Register Page No. : {ledgerData.item.registerPageNo}</p>
                <p>Unit : {ledgerData.item.unit}</p>
              </div>
            </div>

            {renderLedgerTable()}
          </div>
        </div>
      );
    } else if (activeTab === 'stock_ledger') {
      return (
        <div className="tab-pane">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <h2>STOCK LEDGER</h2>
            {ledgerData && (
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-primary" onClick={exportLedgerExcel}><Download size={16} /> Export Excel</button>
                <button className="btn btn-primary" onClick={() => window.print()}><FileText size={16} /> Print</button>
              </div>
            )}
          </div>
          <div className="form-card" style={{ maxWidth: '600px', margin: '0 auto 2rem auto', padding: '1.5rem', backgroundColor: '#f0fdfa', borderRadius: '8px', border: '1px solid #ccfbf1' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ color: '#0d9488', fontWeight: 'bold' }}>Select Item to View Ledger</label>
              <select className="form-control" onChange={(e) => fetchLedgerSilently(e.target.value)} defaultValue="">
                <option value="">-- Select Item --</option>
                {items.map(i => <option key={i.id} value={i.id}>{i.itemName}</option>)}
              </select>
            </div>
          </div>
          
          {ledgerData ? (
            <div className="print-section" style={{ backgroundColor: 'white', padding: '2rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <h2 style={{ textAlign: 'center', color: '#1e293b', marginBottom: '0.5rem' }}>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
              <h3 style={{ textAlign: 'center', color: '#16a34a', marginBottom: '2rem' }}>MISCELLANEOUS STOCK RECEIVED / ISSUE REGISTER</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginBottom: '1rem' }}>
                <div>
                  <p>Stock Box No. : {ledgerData.item.stockBoxNo}</p>
                  <p>Item Name : {ledgerData.item.itemName}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p>Register Page No. : {ledgerData.item.registerPageNo}</p>
                  <p>Unit : {ledgerData.item.unit}</p>
                </div>
              </div>
              {renderLedgerTable()}
            </div>
          ) : (
             <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
               <Database size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
               <p>Please select an item from the dropdown above to view its ledger.</p>
             </div>
          )}
        </div>
      );
    } else if (activeTab === 'reports') {
      return (
        <div className="tab-pane">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <h2>CONSOLIDATED STOCK REPORT</h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-primary" onClick={exportReportExcel}><Download size={16} /> Export Excel</button>
              <button className="btn btn-primary" onClick={() => window.print()}><FileText size={16} /> Print</button>
            </div>
          </div>
          <div className="print-section" style={{ backgroundColor: 'white', padding: '1rem', border: '1px solid #e2e8f0', borderRadius: '8px', overflowX: 'auto' }}>
            <h2 style={{ textAlign: 'center', color: '#1e293b', marginBottom: '0.5rem', display: 'none' }} className="print-only">GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
            <h3 style={{ textAlign: 'center', color: '#16a34a', marginBottom: '2rem', display: 'none' }} className="print-only">CONSOLIDATED STOCK REPORT</h3>
            
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.9rem' }}>
              <thead style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                <tr>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>S.No.</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Item Name</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Category</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Box No.</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Page No.</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Min Stock</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Total Received</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Total Issued</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Current Balance</th>
                  <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {reportsData.map((row, index) => {
                  const isLowStock = row.balance <= row.minimumStock;
                  return (
                    <tr key={index} style={{ backgroundColor: isLowStock ? '#fef2f2' : 'white' }}>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{index + 1}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1', fontWeight: 'bold' }}>{row.itemName}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.category}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.stockBoxNo || '-'}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.registerPageNo || '-'}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.minimumStock}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.receivedQty}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.issuedQty}</td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1', fontWeight: 'bold', color: isLowStock ? '#ef4444' : '#16a34a' }}>
                        {row.balance}
                        {isLowStock && <AlertTriangle size={14} style={{ marginLeft: '4px', verticalAlign: 'middle' }} />}
                      </td>
                      <td style={{ padding: '0.75rem 0.5rem', border: '1px solid #cbd5e1' }}>{row.unit}</td>
                    </tr>
                  );
                })}
                {reportsData.length === 0 && (
                  <tr>
                    <td colSpan="10" style={{ padding: '2rem', color: '#64748b' }}>No data available for reports.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
    return <div className="tab-pane"><h2>Coming Soon...</h2></div>;
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ backgroundColor: '#1e293b', color: 'white', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', color: '#60a5fa' }}>STOCK MANAGEMENT SYSTEM</h1>
          <p style={{ margin: 0, fontSize: '0.875rem', opacity: 0.8 }}>GOVERNMENT HOSPITAL, VIRUDHACHALAM</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span style={{ fontWeight: 'bold' }}>Welcome, {localStorage.getItem('stockReceivedName') || 'MISCELLANEOUS'}</span>
          <button onClick={handleLogout} className="btn btn-outline" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* HORIZONTAL NAVIGATION BAR */}
      <div style={{ backgroundColor: 'white', borderBottom: '1px solid #e2e8f0', padding: '1.5rem', display: 'flex', gap: '1.5rem', justifyContent: 'center', flexWrap: 'wrap', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
        {/* Item Master Card */}
        <div 
          onClick={() => { setActiveTab('item_master'); fetchItems(); }}
          style={{ 
            cursor: 'pointer', border: `2px solid ${activeTab === 'item_master' ? '#16a34a' : '#bbf7d0'}`, 
            backgroundColor: activeTab === 'item_master' ? '#dcfce7' : '#f0fdf4', 
            padding: '1rem', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '180px', transition: 'all 0.2s',
            boxShadow: activeTab === 'item_master' ? '0 4px 6px -1px rgba(22, 163, 74, 0.2)' : 'none'
          }}>
          <ClipboardList size={36} color="#16a34a" style={{ marginBottom: '0.5rem' }} />
          <span style={{ fontWeight: 'bold', color: '#166534', textAlign: 'center', fontSize: '1.1rem' }}>ITEM MASTER</span>
        </div>

        {/* Purchase Entry Card */}
        <div 
          onClick={() => setActiveTab('purchase_entry')}
          style={{ 
            cursor: 'pointer', border: `2px solid ${activeTab === 'purchase_entry' ? '#2563eb' : '#bfdbfe'}`, 
            backgroundColor: activeTab === 'purchase_entry' ? '#dbeafe' : '#eff6ff', 
            padding: '1rem', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '180px', transition: 'all 0.2s',
            boxShadow: activeTab === 'purchase_entry' ? '0 4px 6px -1px rgba(37, 99, 235, 0.2)' : 'none'
          }}>
          <ShoppingCart size={36} color="#2563eb" style={{ marginBottom: '0.5rem' }} />
          <span style={{ fontWeight: 'bold', color: '#1e40af', textAlign: 'center', fontSize: '1.1rem' }}>PURCHASE ENTRY</span>
        </div>

        {/* Issue Entry Card */}
        <div 
          onClick={() => setActiveTab('issue_entry')}
          style={{ 
            cursor: 'pointer', border: `2px solid ${activeTab === 'issue_entry' ? '#ea580c' : '#fed7aa'}`, 
            backgroundColor: activeTab === 'issue_entry' ? '#ffedd5' : '#fff7ed', 
            padding: '1rem', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '180px', transition: 'all 0.2s',
            boxShadow: activeTab === 'issue_entry' ? '0 4px 6px -1px rgba(234, 88, 12, 0.2)' : 'none'
          }}>
          <PackageOpen size={36} color="#ea580c" style={{ marginBottom: '0.5rem' }} />
          <span style={{ fontWeight: 'bold', color: '#9a3412', textAlign: 'center', fontSize: '1.1rem' }}>ISSUE ENTRY</span>
        </div>

        {/* Stock Ledger Card */}
        <div 
          onClick={() => setActiveTab('stock_ledger')}
          style={{ 
            cursor: 'pointer', border: `2px solid ${activeTab === 'stock_ledger' ? '#0d9488' : '#99f6e4'}`, 
            backgroundColor: activeTab === 'stock_ledger' ? '#ccfbf1' : '#f0fdfa', 
            padding: '1rem', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '180px', transition: 'all 0.2s',
            boxShadow: activeTab === 'stock_ledger' ? '0 4px 6px -1px rgba(13, 148, 136, 0.2)' : 'none'
          }}>
          <Database size={36} color="#0d9488" style={{ marginBottom: '0.5rem' }} />
          <span style={{ fontWeight: 'bold', color: '#115e59', textAlign: 'center', fontSize: '1.1rem' }}>STOCK LEDGER</span>
        </div>

        {/* Reports Card */}
        <div 
          onClick={() => setActiveTab('reports')}
          style={{ 
            cursor: 'pointer', border: `2px solid ${activeTab === 'reports' ? '#9333ea' : '#e9d5ff'}`, 
            backgroundColor: activeTab === 'reports' ? '#f3e8ff' : '#faf5ff', 
            padding: '1rem', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '180px', transition: 'all 0.2s',
            boxShadow: activeTab === 'reports' ? '0 4px 6px -1px rgba(147, 51, 234, 0.2)' : 'none'
          }}>
          <FileText size={36} color="#9333ea" style={{ marginBottom: '0.5rem' }} />
          <span style={{ fontWeight: 'bold', color: '#6b21a8', textAlign: 'center', fontSize: '1.1rem' }}>REPORTS</span>
        </div>
      </div>

      {/* Main Content Area */}
      <main style={{ padding: '2rem', flex: 1 }}>
        {error && <div className="error-banner">{error}</div>}
        {loading ? (
          <div className="loading-state">Loading...</div>
        ) : (
          renderContent()
        )}
      </main>
    </div>
  );
};

export default StockReceivedDashboard;
