const fs = require('fs');

const file_path = "f:\\Hospital-Admission-System-main\\frontend\\src\\pages\\AdminDashboard.jsx";

let content = fs.readFileSync(file_path, 'utf-8');

// 1. Insert State Variables and Function
const state_insertion = `
  // Stats Modal States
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
      const today = new Date().toISOString().split('T')[0];
      let url = '';
      let filterFn = (patients) => patients;

      if (type === 'TODAY_ADMISSIONS') {
        url = \`\${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=2000\`;
        filterFn = (patients) => patients.filter(p => p.admissionDate && p.admissionDate.startsWith(today));
      } else if (type === 'TODAY_DISCHARGES') {
        url = \`\${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=2000\`;
        filterFn = (patients) => patients.filter(p => p.dischargeDate && p.dischargeDate.startsWith(today));
      } else if (type === 'OCCUPIED_BEDS') {
        url = \`\${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000\`;
      } else if (type.startsWith('SHIFT_')) {
        url = \`\${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000\`;
        filterFn = (patients) => {
          return patients.filter(p => {
            if (!p.admissionDate || !p.admissionDate.startsWith(today) || !p.admissionTime) return false;
            const timeParts = p.admissionTime.split(':');
            if (timeParts.length < 2) return false;
            const hour = parseInt(timeParts[0], 10);
            if (type === 'SHIFT_1') return hour >= 0 && hour < 6;
            if (type === 'SHIFT_2') return hour >= 6 && hour < 12;
            if (type === 'SHIFT_3') return hour >= 12 && hour < 18;
            if (type === 'SHIFT_4') return hour >= 18 && hour <= 23;
            return false;
          });
        };
      }

      if (url) {
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          const list = data.content || [];
          setStatsModalData(filterFn(list));
        }
      }
    } catch (err) {
      console.error("Error fetching stats modal data:", err);
    } finally {
      setStatsModalLoading(false);
    }
  };
`;

if (!content.includes("const [isStatsModalOpen")) {
    content = content.replace("const [patients, setPatients] = useState([]);", "const [patients, setPatients] = useState([]);\n" + state_insertion);
}

// 2. Insert Modal UI right after <div className="dashboard-wrapper...">
const modal_ui = `
      {/* STATS DETAILS MODAL */}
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
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Age/Sex</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Ward</th>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>Date & Time</th>
                  </tr>
                </thead>
                <tbody>
                  {statsModalData.length > 0 ? statsModalData.map((p, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0', fontWeight: 'bold', color: '#0f172a' }}>{p.patientId || p.customPatientId}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.patientName}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.age} / {p.gender}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>{p.wardName || p.admissionWard || p.dischargeWard || 'N/A'}</td>
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0' }}>
                        {p.admissionDate || p.dischargeDate} {p.admissionTime || p.dischargeTime ? p.admissionTime || p.dischargeTime : ''}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="5" style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>No records found for this metric.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
`;

if (!content.includes("STATS DETAILS MODAL")) {
    const wrapper_match = content.match(/<div className=\{`dashboard-wrapper[^>]+>/);
    if (wrapper_match) {
        const index = wrapper_match.index + wrapper_match[0].length;
        content = content.slice(0, index) + "\n" + modal_ui + content.slice(index);
    }
}

// 3. Add onClick handlers to ALL stat-boxes and shift boxes safely

content = content.replace(
    /(<div className="stat-box green"[^>]*?)onClick=\{[^\}]+\}([^>]*>)/g,
    '$1onClick={() => openStatsModal("TODAY_ADMISSIONS", "Today\'s Admissions")}$2'
);

content = content.replace(
    /(<div className="stat-box red"[^>]*?)onClick=\{[^\}]+\}([^>]*>)/g,
    '$1onClick={() => openStatsModal("TODAY_DISCHARGES", "Today\'s Discharges")}$2'
);

content = content.replace(
    /(<div className="stat-box purple"[^>]*?)onClick=\{[^\}]+\}([^>]*>)/g,
    '$1onClick={() => openStatsModal("OCCUPIED_BEDS", "Occupied Beds / Active Patients")}$2'
);

// We want to replace ALL occurrences of Shift blocks globally in the file (ADMISSION and ACTIVE_PATIENTS tabs).
// Shift 1
content = content.replace(
    /<div style=\{\{\s*background:\s*'linear-gradient\(135deg, #fdfbfb 0%, #ebedee 100%\)'[^>]*?>\s*<h4[^>]*>Shift 1 \(12 AM - 6 AM\)<\/h4>/g,
    '<div style={{ background: \'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)\', padding: \'1rem\', borderRadius: \'8px\', boxShadow: \'0 4px 6px rgba(0,0,0,0.05)\', textAlign: \'center\', border: \'1px solid #e2e8f0\', cursor: \'pointer\' }} onClick={() => openStatsModal(\'SHIFT_1\', \'Shift 1 Admissions (12 AM - 6 AM)\')}>\n                          <h4 style={{ margin: \'0 0 0.5rem 0\', color: \'#475569\', fontSize: \'0.9rem\', textTransform: \'uppercase\' }}>Shift 1 (12 AM - 6 AM)</h4>'
);
// Shift 2
content = content.replace(
    /<div style=\{\{\s*background:\s*'linear-gradient\(135deg, #e0c3fc 0%, #8ec5fc 100%\)'[^>]*?>\s*<h4[^>]*>Shift 2 \(6 AM - 12 PM\)<\/h4>/g,
    '<div style={{ background: \'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)\', padding: \'1rem\', borderRadius: \'8px\', boxShadow: \'0 4px 6px rgba(0,0,0,0.05)\', textAlign: \'center\', border: \'1px solid #e2e8f0\', cursor: \'pointer\' }} onClick={() => openStatsModal(\'SHIFT_2\', \'Shift 2 Admissions (6 AM - 12 PM)\')}>\n                          <h4 style={{ margin: \'0 0 0.5rem 0\', color: \'#475569\', fontSize: \'0.9rem\', textTransform: \'uppercase\' }}>Shift 2 (6 AM - 12 PM)</h4>'
);
// Shift 3
content = content.replace(
    /<div style=\{\{\s*background:\s*'linear-gradient\(135deg, #ffecd2 0%, #fcb69f 100%\)'[^>]*?>\s*<h4[^>]*>Shift 3 \(12 PM - 6 PM\)<\/h4>/g,
    '<div style={{ background: \'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)\', padding: \'1rem\', borderRadius: \'8px\', boxShadow: \'0 4px 6px rgba(0,0,0,0.05)\', textAlign: \'center\', border: \'1px solid #e2e8f0\', cursor: \'pointer\' }} onClick={() => openStatsModal(\'SHIFT_3\', \'Shift 3 Admissions (12 PM - 6 PM)\')}>\n                          <h4 style={{ margin: \'0 0 0.5rem 0\', color: \'#475569\', fontSize: \'0.9rem\', textTransform: \'uppercase\' }}>Shift 3 (12 PM - 6 PM)</h4>'
);
// Shift 4
content = content.replace(
    /<div style=\{\{\s*background:\s*'linear-gradient\(135deg, #cfd9df 0%, #e2ebf0 100%\)'[^>]*?>\s*<h4[^>]*>Shift 4 \(6 PM - 12 AM\)<\/h4>/g,
    '<div style={{ background: \'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 100%)\', padding: \'1rem\', borderRadius: \'8px\', boxShadow: \'0 4px 6px rgba(0,0,0,0.05)\', textAlign: \'center\', border: \'1px solid #e2e8f0\', cursor: \'pointer\' }} onClick={() => openStatsModal(\'SHIFT_4\', \'Shift 4 Admissions (6 PM - 12 AM)\')}>\n                          <h4 style={{ margin: \'0 0 0.5rem 0\', color: \'#475569\', fontSize: \'0.9rem\', textTransform: \'uppercase\' }}>Shift 4 (6 PM - 12 AM)</h4>'
);

fs.writeFileSync(file_path, content, 'utf-8');
console.log("Modal injected correctly using Node.js");
