const fs = require('fs');

const filepath = "f:\\Hospital-Admission-System-main\\frontend\\src\\pages\\AdminDashboard.jsx";

let content = fs.readFileSync(filepath, 'utf-8');

const state_insertion = `
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const [statsModalTitle, setStatsModalTitle] = useState('');
  const [statsModalData, setStatsModalData] = useState([]);
  const [statsModalLoading, setStatsModalLoading] = useState(false);

  const openStatsModal = async (type, title) => {
    setStatsModalTitle(title);
    setIsStatsModalOpen(true);
    setStatsModalLoading(true);
    setStatsModalData([]);
    try {
      const today = getCurrentDate();
      let url = '';
      let filterFn = (patients) => patients;

      if (type === 'TODAY_ADMISSIONS') {
        url = \`\${API_BASE_URL}/api/patients/master-admissions/by-date-range?startDate=\${today}&endDate=\${today}\`;
      } else if (type === 'TODAY_DISCHARGES') {
        url = \`\${API_BASE_URL}/api/patients/discharge-entries/by-date-range?startDate=\${today}&endDate=\${today}\`;
      } else if (type === 'OCCUPIED_BEDS') {
        url = \`\${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000\`;
        filterFn = (res) => res.content || [];
      } else if (type.startsWith('SHIFT_')) {
        url = \`\${API_BASE_URL}/api/patients/master-admissions/by-date-range?startDate=\${today}&endDate=\${today}\`;
        filterFn = (patients) => {
          return patients.filter(p => {
            if (!p.admissionTime) return false;
            const hh = parseInt(p.admissionTime.split(':')[0], 10);
            if (type === 'SHIFT_1') return hh >= 0 && hh < 6;
            if (type === 'SHIFT_2') return hh >= 6 && hh < 12;
            if (type === 'SHIFT_3') return hh >= 12 && hh < 18;
            if (type === 'SHIFT_4') return hh >= 18 && hh < 24;
            return false;
          });
        };
      } else {
        return;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch data');
      const data = await res.json();
      setStatsModalData(filterFn(data));
    } catch (err) {
      console.error(err);
      alert('Failed to load details');
    } finally {
      setStatsModalLoading(false);
    }
  };
`;

content = content.replace(
  "const [printPatientNumber, setPrintPatientNumber] = useState('');\n  const [printPatientId, setPrintPatientId] = useState('');",
  `const [printPatientNumber, setPrintPatientNumber] = useState('');\n  const [printPatientId, setPrintPatientId] = useState('');\n${state_insertion}`
);

const ui_insertion = `
                  <div className="new-adm-stats-boxes">
                    <div className="stat-box green" style={{ cursor: 'pointer' }} onClick={() => openStatsModal('TODAY_ADMISSIONS', "Today's Admissions")} title="Click to view Today's Admissions">
                      <div className="stat-icon">🟢</div>
                      <div className="stat-text">
                        <div className="stat-label">TODAY'S ADMISSIONS</div>
                        <div className="stat-value">{dashboardStats.todaysAdmissions}</div>
                      </div>
                    </div>
                    <div className="stat-box red" style={{ cursor: 'pointer' }} onClick={() => openStatsModal('TODAY_DISCHARGES', "Today's Discharges")} title="Click to view Today's Discharges">
                      <div className="stat-icon">🔴</div>
                      <div className="stat-text">
                        <div className="stat-label">TODAY'S DISCHARGES</div>
                        <div className="stat-value">{dashboardStats.todaysDischarges}</div>
                      </div>
                    </div>
                    <div className="stat-box purple" style={{ cursor: 'pointer' }} onClick={() => openStatsModal('OCCUPIED_BEDS', "Occupied Beds")} title="Click to view Occupied Beds">
                      <div className="stat-icon">🟣</div>
                      <div className="stat-text">
                        <div className="stat-label">NO. OF OCCUPIED BEDS</div>
                        <div className="stat-value">{dashboardStats.occupiedBeds}</div>
                      </div>
                    </div>
                    <div className="stat-box blue" title="Bed Occupancy Report">
                      <div className="stat-icon">🔵</div>
                      <div className="stat-text">
                        <div className="stat-label">BED OCCUPANCY (%)</div>
                        <div className="stat-value">
                          {dashboardStats.occupiedBeds > 0 ? ((dashboardStats.occupiedBeds / 368) * 100).toFixed(2) : "0.00"} %
                        </div>
                      </div>
                    </div>
                    <div className="stat-box orange" title="Sanctioned Beds Report">
                      <div className="stat-icon">🛏️</div>
                      <div className="stat-text">
                        <div className="stat-label">Sanctioned Beds</div>
                        <div className="stat-value">368</div>
                      </div>
                    </div>
                  </div>
                  
                  {/* LIVE SHIFT COUNTS (ADMISSION PAGE) */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem', marginTop: '1.5rem' }}>
                    <div style={{ background: 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_1', 'Shift 1 Admissions (12 AM - 6 AM)')}>
                      <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 1 (12 AM - 6 AM)</h4>
                      <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#1e293b' }}>{dashboardStats.shift1Admissions || 0}</div>
                    </div>
                    <div style={{ background: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_2', 'Shift 2 Admissions (6 AM - 12 PM)')}>
                      <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 2 (6 AM - 12 PM)</h4>
                      <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#1e293b' }}>{dashboardStats.shift2Admissions || 0}</div>
                    </div>
                    <div style={{ background: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_3', 'Shift 3 Admissions (12 PM - 6 PM)')}>
                      <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 3 (12 PM - 6 PM)</h4>
                      <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#1e293b' }}>{dashboardStats.shift3Admissions || 0}</div>
                    </div>
                    <div style={{ background: 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_4', 'Shift 4 Admissions (6 PM - 12 AM)')}>
                      <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 4 (6 PM - 12 AM)</h4>
                      <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#1e293b' }}>{dashboardStats.shift4Admissions || 0}</div>
                    </div>
                  </div>
`;

content = content.replace(
  "Enable All Edit Modes\n                  </label>\n                  \n\n                </div>",
  `Enable All Edit Modes\n                  </label>\n                  ${ui_insertion}\n                </div>`
);

// Add click handlers to ACTIVE_PATIENTS tab shifts
content = content.replace(
    "<div style={{ background: 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0' }}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 1 (12 AM - 6 AM)</h4>",
    "<div style={{ background: 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_1', 'Shift 1 Admissions (12 AM - 6 AM)')}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 1 (12 AM - 6 AM)</h4>"
);
content = content.replace(
    "<div style={{ background: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0' }}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 2 (6 AM - 12 PM)</h4>",
    "<div style={{ background: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_2', 'Shift 2 Admissions (6 AM - 12 PM)')}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 2 (6 AM - 12 PM)</h4>"
);
content = content.replace(
    "<div style={{ background: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0' }}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 3 (12 PM - 6 PM)</h4>",
    "<div style={{ background: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_3', 'Shift 3 Admissions (12 PM - 6 PM)')}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 3 (12 PM - 6 PM)</h4>"
);
content = content.replace(
    "<div style={{ background: 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0' }}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 4 (6 PM - 12 AM)</h4>",
    "<div style={{ background: 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)', padding: '1rem', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', textAlign: 'center', border: '1px solid #e2e8f0', cursor: 'pointer' }} onClick={() => openStatsModal('SHIFT_4', 'Shift 4 Admissions (6 PM - 12 AM)')}>\n                          <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.9rem', textTransform: 'uppercase' }}>Shift 4 (6 PM - 12 AM)</h4>"
);

const modal_ui = `
      {isStatsModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'white', padding: '2rem', borderRadius: '8px', width: '90%', maxWidth: '1000px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, color: '#1e293b' }}>{statsModalTitle} ({statsModalData.length})</h3>
              <button onClick={() => setIsStatsModalOpen(false)} style={{ background: '#ef4444', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Close</button>
            </div>
            
            {statsModalLoading ? (
              <p>Loading...</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>IP No</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Patient Name</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Age/Gender</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Ward</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {statsModalData.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>No records found.</td>
                    </tr>
                  ) : (
                    statsModalData.map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.patientId || p.ipNo}</td>
                        <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0', fontWeight: 'bold' }}>{p.patientName}</td>
                        <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.age} / {p.gender}</td>
                        <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.wardName || p.ward || p.admissionWard}</td>
                        <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0', color: '#2563eb', fontWeight: 'bold' }}>
                          {p.admissionDate || p.dischargeDate} {formatTime12Hour(p.admissionTime || p.dischargeTime)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
`;

content = content.replace("    </div>\n  );\n};\n\nexport default AdminDashboard;", `${modal_ui}\n    </div>\n  );\n};\n\nexport default AdminDashboard;`);

fs.writeFileSync(filepath, content, 'utf-8');
console.log("Done AdminDashboard.jsx update");
