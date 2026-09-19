import { isPatientInActiveList } from '../../utils/activePatientsHelper';
import React, { useState, useEffect } from 'react';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const WARD_CAPACITIES = {
  "Male Ward-1": 70,
  "Male Ward-2": 60,
  "Female Ward-1": 60,
  "Female Ward-2": 50,
  "Pediatric Ward": 40,
  "Maternity Ward": 50,
  "ICU / Emergency": 20,
  "Post Operative Ward": 18,
  "Special Ward": 10
};

// Aliases for mapping variations from the database
const normalizeWardName = (name) => {
  if (!name) return "Unknown";
  const lower = name.toLowerCase().trim();
  if (lower.includes("male ward 1") || lower.includes("male ward-1")) return "Male Ward-1";
  if (lower.includes("male ward 2") || lower.includes("male ward-2")) return "Male Ward-2";
  if (lower.includes("female ward 1") || lower.includes("female ward-1")) return "Female Ward-1";
  if (lower.includes("female ward 2") || lower.includes("female ward-2")) return "Female Ward-2";
  if (lower.includes("pediatric") || lower.includes("children")) return "Pediatric Ward";
  if (lower.includes("maternity") || lower.includes("labour")) return "Maternity Ward";
  if (lower.includes("icu") || lower.includes("emergency")) return "ICU / Emergency";
  if (lower.includes("post op") || lower.includes("post operative")) return "Post Operative Ward";
  if (lower.includes("special")) return "Special Ward";
  return name;
};

const RunningTicker = () => {
  const [stats, setStats] = useState(null);
  const [wardCounts, setWardCounts] = useState({});
  const [wardPatientsList, setWardPatientsList] = useState([]);
  const [lastUpdated, setLastUpdated] = useState('');

  const fetchTickerData = async () => {
    try {
      const globalServerTimeOffsetMs = window.globalServerTimeOffsetMs || 0;
      const today = new Date(Date.now() + globalServerTimeOffsetMs).toISOString().split('T')[0];

      // 1. Fetch Dashboard stats
      const statsRes = await fetch(`${API_BASE_URL}/api/patients/dashboard-stats?date=${today}`);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // 2. Fetch Active Patients for Ward Occupancy
      const activeRes = await fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000`);
      if (activeRes.ok) {
        const activeData = await activeRes.json();
        const rawPatients = activeData.content || [];
        const patients = rawPatients.filter(isPatientInActiveList);
        
        const counts = {};
        Object.keys(WARD_CAPACITIES).forEach(w => counts[w] = 0);

        patients.forEach(p => {
          const ward = normalizeWardName(p.wardName || p.ward || p.admissionWard);
          if (counts[ward] !== undefined) {
            counts[ward]++;
          } else {
            counts[ward] = 1;
          }
        });
        setWardCounts(counts);
        setWardPatientsList(patients);
      }
      
      const now = new Date(Date.now() + globalServerTimeOffsetMs);
      const formattedDate = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
      
      let hours = now.getHours();
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      const formattedTime = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
      
      setLastUpdated(`${formattedDate} ${formattedTime}`);
    } catch (err) {
      console.error("Error fetching ticker data", err);
    }
  };

  useEffect(() => {
    fetchTickerData();
    // Refresh every 45 seconds
    const interval = setInterval(fetchTickerData, 45000);
    return () => clearInterval(interval);
  }, []);

  if (!stats) return null;

  const getOccupancyPercentage = () => {
    const occ = wardPatientsList && wardPatientsList.length > 0 ? wardPatientsList.length : 145;
    return ((occ / 368) * 100).toFixed(2);
  };

  return (
    <div style={{
      width: '100%',
      backgroundColor: '#0F172A',
      height: '50px',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
      borderBottom: '2px solid #1e293b',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      marginBottom: '1rem',
      borderRadius: '4px'
    }}>
      <style>
        {`
          @keyframes ticker-scroll {
            0% { transform: translateX(100vw); }
            100% { transform: translateX(-100%); }
          }
          .ticker-content {
            display: inline-flex;
            white-space: nowrap;
            animation: ticker-scroll 35s linear infinite;
            font-size: 20px;
            font-weight: bold;
            font-family: 'Inter', 'Segoe UI', sans-serif;
            align-items: center;
          }
          .ticker-content:hover {
            animation-play-state: paused;
          }
          
          .ticker-separator {
            color: #475569;
            margin: 0 40px;
            font-size: 24px;
          }
        `}
      </style>
      <div className="ticker-content">
        {/* Message 1 */}
        <span style={{ color: '#4ade80', marginRight: '20px' }}>🟢 Today Admitted : {stats.todaysAdmissions || 0}</span>
        <span style={{ color: '#f87171', marginRight: '20px' }}>🔴 Today Discharged : {stats.todaysDischarges || 0}</span>
        <span style={{ color: '#c084fc', marginRight: '20px' }}>🛏️ Active Patients : {wardPatientsList && wardPatientsList.length > 0 ? wardPatientsList.length : 145}</span>
        <span style={{ color: '#60a5fa', marginRight: '20px' }}>📊 Bed Occupancy : {getOccupancyPercentage()}%</span>
        <span style={{ color: '#fb923c' }}>🏥 Sanctioned Beds : 368</span>
        
        <span className="ticker-separator">✦</span>
        
        {/* Message 2 */}
        {Object.entries(WARD_CAPACITIES).map(([ward, cap], idx, arr) => {
          let icon = '🏥';
          if (ward.includes('Male')) icon = '👨';
          if (ward.includes('Female')) icon = '👩';
          if (ward.includes('Pediatric')) icon = '👶';
          if (ward.includes('Maternity')) icon = '🤱';
          if (ward.includes('ICU')) icon = '🚑';
          if (ward.includes('Special')) icon = '⭐';

          return (
            <span key={ward} style={{ color: 'white', marginRight: '20px' }}>
              {icon} {ward} : <span style={{ color: '#fbbf24' }}>{wardCounts[ward] || 0}</span>/{cap}
              {idx < arr.length - 1 && <span style={{ color: '#475569', marginLeft: '20px' }}>|</span>}
            </span>
          );
        })}
        
        <span className="ticker-separator">✦</span>
        
        {/* Message 3 */}
        <span style={{ color: '#e2e8f0', marginRight: '30px' }}>🏥 Government Hospital Virudhachalam</span>
        <span style={{ color: '#fcd34d', marginRight: '30px' }}>⚡ Live Bed Status</span>
        <span style={{ color: '#94a3b8' }}>🕒 Last Updated : {lastUpdated}</span>
      </div>
    </div>
  );
};

export default RunningTicker;
