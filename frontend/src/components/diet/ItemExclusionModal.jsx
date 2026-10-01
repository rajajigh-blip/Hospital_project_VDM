import React, { useState, useMemo } from 'react';
import { 
  X, 
  Trash2, 
  RotateCcw, 
  Check, 
  AlertTriangle, 
  Utensils, 
  Search, 
  CheckCircle2, 
  Ban, 
  Sparkles, 
  Save, 
  Layers, 
  Egg,
  Info
} from 'lucide-react';

export default function ItemExclusionModal({
  isOpen,
  onClose,
  selectedDate,
  formattedSelectedDate,
  manualTotalDiet = 0,
  manualTotalEgg = 0,
  allMasterItems = [],
  excludedItemIds = [],
  onExcludeItem,
  onReIncludeItem,
  onResetExclusions,
  onSaveAndApply,
  contractorsList = []
}) {
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 1 | 2 | 3 | 4 | 5
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  // Filtered master items based on contractor tab and search
  const filteredItems = allMasterItems.filter(item => {
    if (activeTab !== 'ALL' && item.contractorId !== Number(activeTab)) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const nameTa = (item.itemName || '').toLowerCase();
      const nameEn = (item.itemNameEn || '').toLowerCase();
      return nameTa.includes(q) || nameEn.includes(q);
    }
    return true;
  });

  // Get details of all excluded items
  const excludedItemsList = allMasterItems.filter(item => excludedItemIds.includes(item.itemId));
  const activeItemsCount = allMasterItems.length - excludedItemIds.length;

  const getContractorName = (cId) => {
    const c = contractorsList.find(con => con.code === cId);
    if (c && c.name && c.name.trim()) return `${c.name} (${c.shortName || `Contractor ${c.code}`})`;
    return `Contractor ${cId}`;
  };

  return (
    <div className="modal-overlay no-print" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.75)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      backdropFilter: 'blur(3px)'
    }}>
      <div style={{
        width: '96%',
        maxWidth: '1240px',
        maxHeight: '92vh',
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
        border: '1px solid #cbd5e1',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        
        {/* Modal Header */}
        <div style={{
          backgroundColor: '#0f3b8c',
          color: '#ffffff',
          padding: '1rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '3px solid #f59e0b'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Utensils size={24} style={{ color: '#fbbf24' }} />
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.3px' }}>
                Manual Diet – Daily Food Item Requirement & Exclusion ({formattedSelectedDate})
              </h2>
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '0.85rem', color: '#bfdbfe' }}>
              அன்றைய தினம் வழங்க வேண்டிய உணவுப் பொருட்கள் பட்டியல் மற்றும் தேவையில்லாத பொருட்கள் விலக்கு வசதி
            </p>
          </div>

          <button
            type="button"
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
              justifyContent: 'center',
              opacity: 0.9
            }}
            title="Close"
          >
            <X size={24} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>
          
          {/* Top Summary Metrics Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>தேர்ந்தெடுக்கப்பட்ட தேதி (Date)</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f3b8c' }}>{formattedSelectedDate}</div>
            </div>

            <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Total Diet Patients</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0284c7' }}>{manualTotalDiet}</div>
            </div>

            <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Total Egg Patients</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#d97706' }}>{manualTotalEgg}</div>
            </div>

            <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>Active Items (சேர்க்கப்பட்டவை)</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#16a34a' }}>{activeItemsCount} / {allMasterItems.length}</div>
            </div>

            <div style={{ backgroundColor: '#fff1f2', border: '1.5px solid #fecdd3', borderRadius: '10px', padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.78rem', color: '#be123c', fontWeight: 700 }}>Excluded Items (விலக்கப்பட்டவை)</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#e11d48' }}>{excludedItemIds.length}</div>
            </div>
          </div>

          {/* EXCLUDED ITEMS BOX (அன்றைய தினம் தேவையில்லாத பொருட்கள் பாக்ஸ்) */}
          <div style={{
            backgroundColor: '#fff',
            border: `2px solid ${excludedItemIds.length > 0 ? '#f43f5e' : '#cbd5e1'}`,
            borderRadius: '10px',
            padding: '1rem 1.25rem',
            marginBottom: '1.25rem',
            boxShadow: '0 2px 6px rgba(0,0,0,0.04)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Ban size={20} color={excludedItemIds.length > 0 ? '#e11d48' : '#64748b'} />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: excludedItemIds.length > 0 ? '#9f1239' : '#334155' }}>
                  அன்றைய தினம் தேவையில்லாத பொருட்கள் பாக்ஸ் ({formattedSelectedDate})
                </h3>
                <span style={{
                  backgroundColor: excludedItemIds.length > 0 ? '#ffe4e6' : '#f1f5f9',
                  color: excludedItemIds.length > 0 ? '#be123c' : '#64748b',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '12px',
                  fontSize: '0.8rem',
                  fontWeight: 800
                }}>
                  {excludedItemIds.length} பொருட்கள் விலக்கப்பட்டுள்ளன
                </span>
              </div>

              {excludedItemIds.length > 0 && (
                <button
                  type="button"
                  onClick={onResetExclusions}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#ffffff',
                    color: '#e11d48',
                    border: '1.5px solid #fda4af',
                    padding: '0.35rem 0.8rem',
                    borderRadius: '6px',
                    fontSize: '0.825rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                  title="Reset all exclusions for this date"
                >
                  <RotateCcw size={14} /> அனைத்தையும் மீட்டமை (Restore All)
                </button>
              )}
            </div>

            <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.825rem', color: '#64748b' }}>
              <Info size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px', color: '#3b82f6' }} />
              <strong>குறிப்பு:</strong> நீக்கப்பட்ட பொருட்கள் Master Data-வில் இருந்து நிரந்தரமாக நீக்கப்படாது. இந்தத் தேதிக்கு ({formattedSelectedDate}) மட்டுமே விலக்கப்படும். தேவைப்பட்டால் <strong>[ ↺ மீண்டும் சேர் ]</strong> பட்டனை அழுத்தி மீண்டும் சேர்த்துக் கொள்ளலாம்.
            </p>

            {excludedItemIds.length === 0 ? (
              <div style={{
                backgroundColor: '#f8fafc',
                border: '1px dashed #cbd5e1',
                borderRadius: '8px',
                padding: '0.85rem',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '0.9rem'
              }}>
                ✅ அன்றைய தினம் அனைத்து உணவுப் பொருட்களும் செயலில் உள்ளன (No exclusions). ஏதேனும் பொருள் இன்று தேவையில்லை எனில், கீழே உள்ள பட்டியலில் <strong>[ 🚫 நீக்கு / விலக்கு ]</strong> பட்டனை அழுத்தவும்.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {excludedItemsList.map(item => (
                  <div
                    key={item.itemId}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      backgroundColor: '#fff1f2',
                      border: '1.5px solid #fecdd3',
                      borderRadius: '8px',
                      padding: '0.45rem 0.85rem',
                      boxShadow: '0 1px 3px rgba(225,29,72,0.08)'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#9f1239' }}>
                        🚫 {item.itemName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#be123c', opacity: 0.85 }}>
                        {item.itemNameEn} • {getContractorName(item.contractorId)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReIncludeItem(item.itemId)}
                      style={{
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '0.35rem 0.65rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        boxShadow: '0 1px 2px rgba(22,163,74,0.2)'
                      }}
                      title="மீண்டும் இந்தத் தேதியில் சேர்த்துக் கொள்ளவும்"
                    >
                      <RotateCcw size={12} /> மீண்டும் சேர்
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Filter Tabs & Search Bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}>
            {/* Tabs */}
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  border: activeTab === 'ALL' ? '2px solid #0f3b8c' : '1px solid #cbd5e1',
                  backgroundColor: activeTab === 'ALL' ? '#0f3b8c' : '#ffffff',
                  color: activeTab === 'ALL' ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                அனைத்துப் பொருட்கள் ({allMasterItems.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(1)}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  border: activeTab === 1 ? '2px solid #2563eb' : '1px solid #cbd5e1',
                  backgroundColor: activeTab === 1 ? '#2563eb' : '#ffffff',
                  color: activeTab === 1 ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Contractor 1 (Srinivasan B) ({allMasterItems.filter(i => i.contractorId === 1).length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(2)}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  border: activeTab === 2 ? '2px solid #059669' : '1px solid #cbd5e1',
                  backgroundColor: activeTab === 2 ? '#059669' : '#ffffff',
                  color: activeTab === 2 ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Contractor 2 (Jamunali JM) ({allMasterItems.filter(i => i.contractorId === 2).length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(3)}
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '7px',
                  border: activeTab === 3 ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                  backgroundColor: activeTab === 3 ? '#7c3aed' : '#ffffff',
                  color: activeTab === 3 ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Contractor 3 (Provisions) ({allMasterItems.filter(i => i.contractorId === 3).length})
              </button>
            </div>

            {/* Search Input */}
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="பொருளைத் தேடவும்..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.45rem 0.75rem 0.45rem 2rem',
                  borderRadius: '7px',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Master Calculation & Exclusion Table */}
          <div style={{
            backgroundColor: '#ffffff',
            border: '1.5px solid #cbd5e1',
            borderRadius: '10px',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#0f3b8c', color: '#ffffff' }}>
                  <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center', width: '55px', borderRight: '1px solid #1e40af' }}>வ.எண்</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'left', borderRight: '1px solid #1e40af' }}>பொருள் பெயர் (Food Item)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'left', width: '180px', borderRight: '1px solid #1e40af' }}>ஒப்பந்தக்காரர் (Contractor)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'center', width: '110px', borderRight: '1px solid #1e40af' }}>நபர் வீதம் (Rate)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'center', width: '80px', borderRight: '1px solid #1e40af' }}>அலகு (Unit)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'right', width: '130px', borderRight: '1px solid #1e40af' }}>அன்றைய தேவை (Qty)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'center', width: '120px', borderRight: '1px solid #1e40af' }}>நிலை (Status)</th>
                  <th style={{ padding: '0.65rem 0.75rem', textAlign: 'center', width: '160px' }}>நடவடிக்கை (Action)</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item, idx) => {
                  const isExcluded = excludedItemIds.includes(item.itemId);
                  return (
                    <tr
                      key={item.itemId}
                      style={{
                        backgroundColor: isExcluded ? '#fff1f2' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc'),
                        borderBottom: '1px solid #e2e8f0',
                        opacity: isExcluded ? 0.75 : 1,
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <td style={{ padding: '0.55rem 0.5rem', textAlign: 'center', fontWeight: 700, color: isExcluded ? '#9f1239' : '#0f3b8c', borderRight: '1px solid #e2e8f0' }}>
                        {idx + 1}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', borderRight: '1px solid #e2e8f0' }}>
                        <div style={{
                          fontWeight: 700,
                          fontSize: '0.925rem',
                          color: isExcluded ? '#be123c' : '#0f172a',
                          textDecoration: isExcluded ? 'line-through' : 'none'
                        }}>
                          {item.itemName}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {item.itemNameEn}
                        </div>
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.825rem', color: '#334155', borderRight: '1px solid #e2e8f0' }}>
                        {getContractorName(item.contractorId)}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'center', fontWeight: 600, color: '#334155', borderRight: '1px solid #e2e8f0' }}>
                        {item.perPersonQty}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'center', fontWeight: 700, color: '#0f3b8c', borderRight: '1px solid #e2e8f0' }}>
                        {item.unit}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 800, fontSize: '0.95rem', color: isExcluded ? '#9f1239' : '#059669', borderRight: '1px solid #e2e8f0' }}>
                        {item.roundedQty} {item.unit}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'center', borderRight: '1px solid #e2e8f0' }}>
                        {isExcluded ? (
                          <span style={{
                            backgroundColor: '#ffe4e6',
                            color: '#be123c',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}>
                            <Ban size={12} /> விலக்கப்பட்டது
                          </span>
                        ) : (
                          <span style={{
                            backgroundColor: '#dcfce7',
                            color: '#15803d',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '12px',
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}>
                            <Check size={12} /> தேவை
                          </span>
                        )}
                      </td>

                      <td style={{ padding: '0.55rem 0.75rem', textAlign: 'center' }}>
                        {isExcluded ? (
                          <button
                            type="button"
                            onClick={() => onReIncludeItem(item.itemId)}
                            style={{
                              backgroundColor: '#16a34a',
                              color: '#ffffff',
                              border: 'none',
                              padding: '0.35rem 0.8rem',
                              borderRadius: '6px',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              boxShadow: '0 1px 2px rgba(22,163,74,0.2)'
                            }}
                            title="Restore item for this date"
                          >
                            <RotateCcw size={13} /> மீண்டும் சேர்
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onExcludeItem(item.itemId)}
                            style={{
                              backgroundColor: '#ffffff',
                              color: '#e11d48',
                              border: '1.5px solid #fda4af',
                              padding: '0.35rem 0.8rem',
                              borderRadius: '6px',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              boxShadow: '0 1px 2px rgba(225,29,72,0.08)'
                            }}
                            title={`Exclude ${item.itemName} for ${formattedSelectedDate} only`}
                          >
                            <Ban size={13} /> நீக்கு / விலக்கு
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

        </div>

        {/* Modal Footer */}
        <div style={{
          backgroundColor: '#f1f5f9',
          borderTop: '1px solid #cbd5e1',
          padding: '1rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
            செயலில் உள்ள பொருட்கள்: <strong>{activeItemsCount}</strong> | விலக்கப்பட்டவை: <strong style={{ color: '#e11d48' }}>{excludedItemIds.length}</strong>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                backgroundColor: '#ffffff',
                color: '#475569',
                border: '1.5px solid #cbd5e1',
                padding: '0.55rem 1.15rem',
                borderRadius: '7px',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              ✕ Close
            </button>

            <button
              type="button"
              onClick={onSaveAndApply}
              style={{
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                padding: '0.55rem 1.35rem',
                borderRadius: '7px',
                fontWeight: 700,
                fontSize: '0.925rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 4px rgba(37,99,235,0.25)'
              }}
              title="Save exclusions and apply to Diet calculation"
            >
              <Save size={16} /> 💾 Save & Apply Diet (சேமி & கணக்கீடு செய்)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
