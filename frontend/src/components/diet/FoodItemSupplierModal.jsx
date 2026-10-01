import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, RotateCcw, Check, Building2, Utensils, Printer, Save } from 'lucide-react';
import {
  DEFAULT_CONTRACTORS,
  getStoredContractors,
  saveStoredContractors,
  getStoredDietItems,
  saveStoredDietItems,
  DIET_ITEM_MASTER
} from '../../utils/activePatientsHelper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

export default function FoodItemSupplierModal({
  isOpen,
  onClose,
  initialTab = 'assignment', // 'assignment' | 'contractors'
  onAssignmentsUpdated,
  onOpenContractorSheet
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [contractors, setContractors] = useState(() => getStoredContractors());
  const [items, setItems] = useState(() => getStoredDietItems());
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  
  // State for Add Food Item modal / drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItem, setNewItem] = useState({
    itemName: '',
    itemNameEn: '',
    perPersonQty: '0.050',
    unit: 'Kg',
    wastageRate: 0,
    contractorId: 1,
    isEgg: false
  });

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setContractors(getStoredContractors());
      setItems(getStoredDietItems());
      setSaveSuccessMsg('');

      // Also sync from backend PostgreSQL database
      fetch(`${API_BASE_URL}/api/diet/config`)
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data && data.contractors) {
            try {
              const parsedC = typeof data.contractors === 'string' ? JSON.parse(data.contractors) : data.contractors;
              if (Array.isArray(parsedC) && parsedC.length > 0) {
                const verifiedC = parsedC.map(c => {
                  if (c.code === 1 && (!c.name || !c.name.trim())) return { ...c, name: 'Srinivasan B' };
                  if (c.code === 2 && (!c.name || !c.name.trim())) return { ...c, name: 'Jamunali JM' };
                  return c;
                });
                setContractors(verifiedC);
                saveStoredContractors(verifiedC);
              }
            } catch (e) {}
          }
          if (data && data.items) {
            try {
              const parsedI = typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
              if (Array.isArray(parsedI) && parsedI.length > 0) {
                setItems(parsedI);
                saveStoredDietItems(parsedI);
              }
            } catch (e) {}
          }
        })
        .catch(err => console.error('Error syncing diet config from DB', err));
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleContractorChange = (code, field, val) => {
    setContractors(prev =>
      prev.map(c => (c.code === code ? { ...c, [field]: val } : c))
    );
  };

  const handleItemContractorChange = (itemId, contractorId) => {
    const cid = parseInt(contractorId, 10);
    const targetContractor = contractors.find(c => c.code === cid);
    const cName = targetContractor ? targetContractor.name : `Contractor ${cid}`;

    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, contractorId: cid, contractorName: cName }
          : item
      )
    );
  };

  const handleSaveAll = async () => {
    saveStoredContractors(contractors);
    saveStoredDietItems(items);
    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(items, contractors);
    }

    // Persist to backend database PostgreSQL
    try {
      await fetch(`${API_BASE_URL}/api/diet/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractors: JSON.stringify(contractors),
          items: JSON.stringify(items)
        })
      });
    } catch (err) {
      console.error('Failed to sync diet config to backend DB', err);
    }

    setSaveSuccessMsg('அனைத்து மாற்றங்களும் வெற்றிகரமாக சேமிக்கப்பட்டன! (Saved to DB & LocalStorage!)');
    setTimeout(() => setSaveSuccessMsg(''), 3500);
  };

  const handleDownloadDbBackup = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/diet/backup`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const nowStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        a.download = `hospitalDiet_db_backup_${nowStr}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        return;
      }
    } catch (e) {
      console.error('Error fetching backend diet backup', e);
    }

    const backupObj = {
      backupType: 'hospitalDiet_db_backup',
      hospital: 'Government Hospital, Virudhachalam',
      timestamp: new Date().toISOString(),
      contractors,
      items
    };
    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospitalDiet_db_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleQtyChange = (itemId, val) => {
    const num = parseFloat(val);
    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, perPersonQty: isNaN(num) ? '' : num }
          : item
      )
    );
  };

  const handleWastageChange = (itemId, val) => {
    const num = parseFloat(val);
    setItems(prev =>
      prev.map(item =>
        item.itemId === itemId
          ? { ...item, wastageRate: isNaN(num) ? 0 : num }
          : item
      )
    );
  };

  const handleResetToDefaults = () => {
    if (window.confirm('அனைத்து உணவுப் பொருள் மற்றும் சப்ளையர் அமைப்புகளையும் முன்னிருப்பு 35 பொருட்கள் நிலைக்கு மாற்றவா? (Reset all food item assignments and contractor codes to default 35 items?)')) {
      localStorage.removeItem('gh_diet_contractors_master');
      localStorage.removeItem('gh_diet_food_items_master');
      localStorage.removeItem('gh_diet_items_version');
      localStorage.removeItem('gh_diet_contractors_version');
      const defC = DEFAULT_CONTRACTORS;
      const defI = DIET_ITEM_MASTER;
      setContractors(defC);
      setItems(defI);
      saveStoredContractors(defC);
      saveStoredDietItems(defI);
      if (onAssignmentsUpdated) {
        onAssignmentsUpdated(defI, defC);
      }
      setSaveSuccessMsg('முன்னிருப்பு 35 பொருட்கள் நிலைக்கு மாற்றப்பட்டது! (Reset to defaults!)');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    }
  };

  const handleAddNewItem = (e) => {
    e.preventDefault();
    if (!newItem.itemName.trim()) {
      alert('தயவுசெய்து உணவுப் பொருளின் பெயரை உள்ளிடவும் (Please enter food item name)');
      return;
    }

    const nextId = items.length > 0 ? Math.max(...items.map(i => i.itemId || 0)) + 1 : 1;
    const cid = parseInt(newItem.contractorId, 10) || 1;
    const targetContractor = contractors.find(c => c.code === cid);

    const created = {
      itemId: nextId,
      serialNo: items.filter(i => i.contractorId === cid).length + 1,
      contractorId: cid,
      contractorName: targetContractor ? targetContractor.name : `Contractor ${cid}`,
      itemName: newItem.itemName.trim(),
      itemNameEn: newItem.itemNameEn.trim() || newItem.itemName.trim(),
      perPersonQty: parseFloat(newItem.perPersonQty) || 0.010,
      wastageRate: parseFloat(newItem.wastageRate) || 0,
      unit: newItem.unit || 'Kg',
      isEgg: !!newItem.isEgg,
      isCustom: true
    };

    const updated = [...items, created];
    setItems(updated);
    saveStoredDietItems(updated);
    if (onAssignmentsUpdated) {
      onAssignmentsUpdated(updated, contractors);
    }

    setShowAddForm(false);
    setNewItem({
      itemName: '',
      itemNameEn: '',
      perPersonQty: '0.050',
      unit: 'Kg',
      wastageRate: 0,
      contractorId: 1,
      isEgg: false
    });
    setSaveSuccessMsg(`உணவுப் பொருள் "${created.itemName}" சேர்க்கப்பட்டது! (Added successfully!)`);
    setTimeout(() => setSaveSuccessMsg(''), 3000);
  };

  const handleDeleteItem = (itemId) => {
    const item = items.find(i => i.itemId === itemId);
    if (!item) return;
    if (window.confirm(`"${item.itemName}" உணவுப் பொருளை நீக்கவா? (Delete this item?)`)) {
      const updated = items.filter(i => i.itemId !== itemId);
      setItems(updated);
      saveStoredDietItems(updated);
      if (onAssignmentsUpdated) {
        onAssignmentsUpdated(updated, contractors);
      }
    }
  };

  // Helper to count items assigned to a contractor code
  const getAssignedCount = (code) => {
    return items.filter(i => i.contractorId === code).length;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '1150px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
          overflow: 'hidden',
          border: '1px solid #cbd5e1'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1rem 1.5rem',
            backgroundColor: '#0f3b8c',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #0b2d6b'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils size={24} style={{ color: '#fbbf24' }} />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.3px', color: '#ffffff' }}>
                Food Item–Supplier Assignment
              </h2>
              <div style={{ fontSize: '0.85rem', color: '#cbd5e1', marginTop: '2px' }}>
                உணவுப் பொருள் – சப்ளையர் ஒதுக்கீடு & ஒப்பந்ததாரர் குறியீடு மேலாண்மை
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              cursor: 'pointer',
              padding: '0.4rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Close"
          >
            <X size={22} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            padding: '0 1rem'
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('assignment')}
            style={{
              padding: '0.85rem 1.5rem',
              border: 'none',
              backgroundColor: 'transparent',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: activeTab === 'assignment' ? '#0f3b8c' : '#64748b',
              borderBottom: activeTab === 'assignment' ? '3px solid #0f3b8c' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.15s ease'
            }}
          >
            <Utensils size={18} />
            Food Item–Supplier Assignment ({items.length} Items)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contractors')}
            style={{
              padding: '0.85rem 1.5rem',
              border: 'none',
              backgroundColor: 'transparent',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: activeTab === 'contractors' ? '#0f3b8c' : '#64748b',
              borderBottom: activeTab === 'contractors' ? '3px solid #0f3b8c' : '3px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.15s ease'
            }}
          >
            <Building2 size={18} />
            Contractor Code Table (1 to 5 Typing)
          </button>
        </div>

        {/* Notification Banner */}
        {saveSuccessMsg && (
          <div
            style={{
              backgroundColor: '#ecfdf5',
              borderLeft: '4px solid #10b981',
              color: '#065f46',
              padding: '0.65rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontWeight: 600,
              fontSize: '0.9rem'
            }}
          >
            <Check size={18} />
            {saveSuccessMsg}
          </div>
        )}

        {/* Content Body */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flexGrow: 1, backgroundColor: '#ffffff' }}>
          
          {/* ===================== TAB 1: FOOD ITEM SUPPLIER ASSIGNMENT ===================== */}
          {activeTab === 'assignment' && (
            <div>
              {/* Actions & Description Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f1f5f9',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                    Food Item–Supplier Assignment Table
                  </h3>
                  <div style={{ fontSize: '0.825rem', color: '#64748b', marginTop: '2px' }}>
                    ஒவ்வொரு உணவுப் பொருளுக்கும் உரிய Contractor Code (1, 2, 3, 4, 5) சப்ளையரைத் தேர்வு செய்யவும்.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#16a34a',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)'
                    }}
                  >
                    <Plus size={16} /> + Add Food Item Supplier
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAll}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                  >
                    <Save size={16} /> Save Changes
                  </button>

                  <button
                    type="button"
                    onClick={handleResetToDefaults}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#ffffff',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '6px',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: 'pointer'
                    }}
                    title="Reset to factory defaults"
                  >
                    <RotateCcw size={15} /> Reset
                  </button>
                </div>
              </div>

              {/* Inline Add Food Item Supplier Form */}
              {showAddForm && (
                <form
                  onSubmit={handleAddNewItem}
                  style={{
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #93c5fd',
                    borderRadius: '8px',
                    padding: '1rem 1.25rem',
                    marginBottom: '1.25rem',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#1e40af' }}>
                      + புதிய உணவுப் பொருள் சேர்க்கவும் (Add New Food Item Supplier)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        உணவுப் பொருள் பெயர் (Tamil) *
                      </label>
                      <input
                        type="text"
                        required
                        value={newItem.itemName}
                        onChange={(e) => setNewItem({ ...newItem, itemName: e.target.value })}
                        placeholder="எ.கா: பாசிப்பருப்பு"
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        English Name
                      </label>
                      <input
                        type="text"
                        value={newItem.newItemEn}
                        onChange={(e) => setNewItem({ ...newItem, itemNameEn: e.target.value })}
                        placeholder="e.g.: Green Gram / Moong Dal"
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        Food Supplier (Contractor Code 1,2,3,4,5) *
                      </label>
                      <select
                        value={newItem.contractorId}
                        onChange={(e) => setNewItem({ ...newItem, contractorId: parseInt(e.target.value, 10) })}
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white', fontWeight: 600 }}
                      >
                        {contractors.map(c => (
                          <option key={c.code} value={c.code}>
                            Contractor Code {c.code}: {c.name || `Contractor ${c.code}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        ஒருவருக்கான அளவு (Per Person Qty)
                      </label>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <input
                          type="number"
                          step="0.001"
                          required
                          value={newItem.perPersonQty}
                          onChange={(e) => setNewItem({ ...newItem, perPersonQty: e.target.value })}
                          style={{ flex: 1, padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                        <select
                          value={newItem.unit}
                          onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                          style={{ width: '90px', padding: '0.45rem 0.4rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white' }}
                        >
                          <option value="Kg">Kg</option>
                          <option value="Nos">Nos</option>
                          <option value="Litre">Litre</option>
                          <option value="Grams">Grams</option>
                          <option value="Pkt">Pkt</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>
                        கழிவு விகிதம் (Wastage Rate)
                      </label>
                      <select
                        value={newItem.wastageRate}
                        onChange={(e) => setNewItem({ ...newItem, wastageRate: parseFloat(e.target.value) })}
                        style={{ width: '100%', padding: '0.45rem 0.6rem', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: 'white' }}
                      >
                        <option value={0}>0% (கழிவு இல்லை / Nil)</option>
                        <option value={0.125}>1/8 (12.5% Wastage)</option>
                        <option value={0.250}>1/4 (25% Wastage)</option>
                        <option value={0.333}>1/3 (33.3% Wastage)</option>
                        <option value={0.500}>1/2 (50% Wastage)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', marginTop: '1.4rem' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                        <input
                          type="checkbox"
                          checked={newItem.isEgg}
                          onChange={(e) => setNewItem({ ...newItem, isEgg: e.target.checked })}
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                        />
                        முட்டை வார்டு நோயாளிகளுக்கு மட்டும் (Egg Count only)
                      </label>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      style={{ padding: '0.4rem 0.85rem', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      style={{ padding: '0.4rem 1.1rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '5px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                      + Save New Item
                    </button>
                  </div>
                </form>
              )}

              {/* Food Item–Supplier Assignment Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.925rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                      <th style={{ padding: '0.75rem 0.5rem', border: '1px solid #0b2d6b', width: '55px', textAlign: 'center' }}>S.No.</th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left' }}>
                        Food Item Name (auto showed)
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left', minWidth: '320px' }}>
                        Food Supplier Dropdown Contractor Code, 1, 2, 3, 4, 5
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '130px' }}>
                        Per Person Qty
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '110px' }}>
                        Wastage
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '90px' }}>
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const assignedContractor = contractors.find(c => c.code === item.contractorId);
                      const isContractor4or5 = item.contractorId === 4 || item.contractorId === 5;

                      return (
                        <tr
                          key={item.itemId || idx}
                          style={{
                            backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                            borderBottom: '1px solid #e2e8f0',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          <td style={{ padding: '0.6rem 0.5rem', textAlign: 'center', fontWeight: 600, color: '#64748b', border: '1px solid #e2e8f0' }}>
                            {idx + 1}
                          </td>
                          <td style={{ padding: '0.6rem 0.75rem', border: '1px solid #e2e8f0' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
                              {item.itemName}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '1px' }}>
                              {item.itemNameEn}
                              {item.isEgg && (
                                <span style={{ marginLeft: '0.5rem', backgroundColor: '#fef3c7', color: '#92400e', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                  Egg Only
                                </span>
                              )}
                              {item.isCustom && (
                                <span style={{ marginLeft: '0.5rem', backgroundColor: '#dcfce7', color: '#166534', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                  Custom Item
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Food Supplier Dropdown Contractor Code, 1, 2, 3, 4, 5 */}
                          <td style={{ padding: '0.6rem 0.75rem', border: '1px solid #e2e8f0' }}>
                            <select
                              value={item.contractorId || 1}
                              onChange={(e) => handleItemContractorChange(item.itemId, e.target.value)}
                              style={{
                                width: '100%',
                                padding: '0.45rem 0.65rem',
                                borderRadius: '6px',
                                border: isContractor4or5 ? '2px solid #8b5cf6' : '1.5px solid #3b82f6',
                                backgroundColor: '#ffffff',
                                fontSize: '0.9rem',
                                fontWeight: 700,
                                color: '#1e293b',
                                cursor: 'pointer'
                              }}
                            >
                              {contractors.map(c => (
                                <option key={c.code} value={c.code}>
                                  Contractor Code {c.code}: {c.name || `Contractor ${c.code}`}
                                </option>
                              ))}
                            </select>
                            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '3px' }}>
                              Current Supplier: <strong>{assignedContractor ? assignedContractor.name : `Contractor ${item.contractorId}`}</strong>
                            </div>
                          </td>

                          {/* Per Person Qty */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <input
                                type="number"
                                step="0.001"
                                value={item.perPersonQty}
                                onChange={(e) => handleQtyChange(item.itemId, e.target.value)}
                                style={{
                                  width: '64px',
                                  padding: '0.25rem 0.35rem',
                                  borderRadius: '4px',
                                  border: '1px solid #cbd5e1',
                                  textAlign: 'center',
                                  fontWeight: 600,
                                  fontSize: '0.85rem'
                                }}
                              />
                              <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>
                                {item.unit}
                              </span>
                            </div>
                          </td>

                          {/* Wastage */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <select
                              value={item.wastageRate || 0}
                              onChange={(e) => handleWastageChange(item.itemId, e.target.value)}
                              style={{
                                padding: '0.25rem 0.4rem',
                                borderRadius: '4px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                backgroundColor: item.wastageRate > 0 ? '#fff7ed' : '#ffffff',
                                color: item.wastageRate > 0 ? '#9a3412' : '#475569',
                                cursor: 'pointer'
                              }}
                            >
                              <option value={0}>— (Nil)</option>
                              <option value={0.125}>1/8 (12.5%)</option>
                              <option value={0.25}>1/4 (25%)</option>
                              <option value={0.333}>1/3 (33%)</option>
                              <option value={0.5}>1/2 (50%)</option>
                            </select>
                          </td>

                          {/* Action */}
                          <td style={{ padding: '0.5rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.itemId)}
                              style={{
                                backgroundColor: '#fee2e2',
                                color: '#dc2626',
                                border: '1px solid #fca5a5',
                                padding: '0.3rem 0.55rem',
                                borderRadius: '5px',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                transition: 'all 0.15s ease'
                              }}
                              title={`"${item.itemName}" பொருளை நீக்கு`}
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================== TAB 2: CONTRACTOR CODE TABLE (1 to 5 Typing) ===================== */}
          {activeTab === 'contractors' && (
            <div>
              {/* Header Info */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginBottom: '1rem',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#f1f5f9',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                    Contractor Code Table (1=Typing, 2=Typing, 3=Typing, 4=Typing, 5=Typing)
                  </h3>
                  <div style={{ fontSize: '0.825rem', color: '#64748b', marginTop: '2px' }}>
                    ஒப்பந்ததாரர் குறியீடு 1 முதல் 5 வரை உள்ள சப்ளையர்களின் பெயர்களை டைப் செய்யவும் (Type contractor agency names).
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1.1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.2)'
                    }}
                  >
                    <Save size={16} /> 💾 Save Contractor Codes
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadDbBackup}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#059669',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '6px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
                    }}
                    title="Download complete Hospital Diet database backup"
                  >
                    💾 hospitalDiet_db_backup
                  </button>

                  <button
                    type="button"
                    onClick={handleResetToDefaults}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      backgroundColor: '#ffffff',
                      color: '#475569',
                      border: '1px solid #cbd5e1',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '6px',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: 'pointer'
                    }}
                  >
                    <RotateCcw size={15} /> Reset
                  </button>
                </div>
              </div>

              {/* Contractor Code Table */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.925rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', width: '110px', textAlign: 'center' }}>
                        Contractor Code
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'left', minWidth: '320px' }}>
                        Contractor Name / Supplier Name (Typing)
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '130px' }}>
                        Assigned Items
                      </th>
                      <th style={{ padding: '0.75rem 0.75rem', border: '1px solid #0b2d6b', textAlign: 'center', width: '140px' }}>
                        Daily Sheet
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {contractors.map((c) => {
                      const count = getAssignedCount(c.code);
                      const badgeColors = {
                        1: { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd' },
                        2: { bg: '#e0f2fe', text: '#0369a1', border: '#7dd3fc' },
                        3: { bg: '#e0e7ff', text: '#4338ca', border: '#a5b4fc' },
                        4: { bg: '#f3e8ff', text: '#6b21a8', border: '#d8b4fe' },
                        5: { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8' }
                      };
                      const color = badgeColors[c.code] || { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' };

                      return (
                        <tr
                          key={c.code}
                          style={{
                            backgroundColor: '#ffffff',
                            borderBottom: '1px solid #e2e8f0',
                            transition: 'background-color 0.15s ease'
                          }}
                        >
                          {/* Contractor Code */}
                          <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                backgroundColor: color.bg,
                                color: color.text,
                                border: `1px solid ${color.border}`,
                                padding: '0.35rem 0.75rem',
                                borderRadius: '6px',
                                fontWeight: 800,
                                fontSize: '0.95rem'
                              }}
                            >
                              Code {c.code}
                            </span>
                          </td>

                          {/* 1=Typing, 2=Typing, 3=Typing, 4=Typing, 5=Typing */}
                          <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontWeight: 700, color: '#64748b', fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                                {c.code} =
                              </span>
                              <input
                                type="text"
                                value={c.name || ''}
                                onChange={(e) => handleContractorChange(c.code, 'name', e.target.value)}
                                placeholder={`ஒப்பந்ததாரர் பெயர் உள்ளிடவும் / Type Contractor ${c.code} Name...`}
                                style={{
                                  width: '100%',
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '6px',
                                  border: '1.5px solid #94a3b8',
                                  fontSize: '0.95rem',
                                  fontWeight: 600,
                                  color: '#0f172a'
                                }}
                              />
                            </div>
                          </td>

                          {/* Assigned Items Count */}
                          <td style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                backgroundColor: count > 0 ? '#eff6ff' : '#f1f5f9',
                                color: count > 0 ? '#1d4ed8' : '#64748b',
                                border: count > 0 ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                                padding: '0.3rem 0.65rem',
                                borderRadius: '999px',
                                fontWeight: 700,
                                fontSize: '0.85rem'
                              }}
                            >
                              {count} {count === 1 ? 'Item' : 'Items'}
                            </span>
                          </td>

                          {/* Direct Print A4 Link */}
                          <td style={{ padding: '0.75rem', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                            <button
                              type="button"
                              onClick={() => {
                                handleSaveAll();
                                if (onOpenContractorSheet) {
                                  onOpenContractorSheet(c.code);
                                }
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                backgroundColor: '#0f172a',
                                color: '#ffffff',
                                border: 'none',
                                padding: '0.4rem 0.75rem',
                                borderRadius: '6px',
                                fontWeight: 600,
                                fontSize: '0.825rem',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                              title={`Open Daily Requirement A4 Sheet for Contractor ${c.code}`}
                            >
                              <Printer size={13} /> View A4
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Instructions Guide */}
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px dashed #cbd5e1',
                  fontSize: '0.85rem',
                  color: '#475569'
                }}
              >
                <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem' }}>
                  📌 குறிப்பு (Notes):
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
                  <li>ஒப்பந்ததாரர் குறியீடு 1 முதல் 5 வரை (Contractor Code 1, 2, 3, 4, 5) நீங்கள் விரும்பும் பெயரை உள்ளிடலாம்.</li>
                  <li>பெயரை உள்ளிட்ட பிறகு <strong>"Save Contractor Codes"</strong> பட்டனை அழுத்தவும்.</li>
                  <li>பின்னர் "Food Item–Supplier Assignment" பக்கத்தில் ஒவ்வொரு உணவுப் பொருளுக்கும் உரிய Contractor Code-ஐத் தேர்வு செய்யலாம்.</li>
                  <li>முகப்புப் பக்கத்தில் உள்ள Contractor A4 பொத்தான்களிலும், அச்சிடும் படிவங்களிலும் நீங்கள் உள்ளிட்ட பெயர்கள் தானாகவே மாற்றப்படும்.</li>
                </ul>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            backgroundColor: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            Govt Hospital Virudhachalam • Diet Management System
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={handleSaveAll}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: '#2563eb',
                color: 'white',
                border: 'none',
                padding: '0.5rem 1.25rem',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <Save size={16} /> Save All
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.5rem 1.1rem',
                backgroundColor: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                fontWeight: 600,
                fontSize: '0.9rem',
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
