import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, Download, Printer, Eye, Lock, ArrowLeft, Loader2, AlertCircle, Calendar, User, Hash } from 'lucide-react';
import './LoginPage.css'; // Let's reuse LoginPage styles or create custom styling.

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const Form16Portal = () => {
  const [pan, setPan] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [records, setRecords] = useState([]);
  const [error, setError] = useState('');
  const [viewingPdfId, setViewingPdfId] = useState(null);
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!pan || pan.trim().length !== 10) {
      setError('சரியான 10-இலக்க PAN எண்ணை உள்ளிடவும் / Please enter a valid 10-digit PAN number.');
      return;
    }
    setError('');
    setLoading(true);
    setRecords([]);

    try {
      const formattedPan = pan.trim().toUpperCase();
      const res = await fetch(`${API_BASE_URL}/api/form16/search?pan=${formattedPan}`);
      if (res.ok) {
        const data = await res.json();
        setRecords(data);
        setSearched(true);
        if (data.length === 0) {
          setError('உள்ளிடப்பட்ட PAN எண்ணிற்கு Form-16 கோப்புகள் ஏதும் இல்லை / No Form-16 records found for this PAN.');
        }
      } else {
        setError('தேடுவதில் பிழை ஏற்பட்டது. பின்னர் மீண்டும் முயற்சிக்கவும் / Error searching records. Please try again later.');
      }
    } catch (err) {
      setError('சேவையகத்துடன் இணைக்க முடியவில்லை / Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (id, fileName) => {
    const formattedPan = pan.trim().toUpperCase();
    const url = `${API_BASE_URL}/api/form16/download/${id}?pan=${formattedPan}`;
    
    // Create an anchor element to trigger download
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = async (id) => {
    const formattedPan = pan.trim().toUpperCase();
    const url = `${API_BASE_URL}/api/form16/download/${id}?pan=${formattedPan}`;
    
    try {
      const res = await fetch(url);
      if (!res.ok) {
        alert('Could not retrieve PDF for printing.');
        return;
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = blobUrl;
      document.body.appendChild(iframe);
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (err) {
      alert('Error printing file: ' + err.message);
    }
  };

  const handleOpen = (id) => {
    const formattedPan = pan.trim().toUpperCase();
    const url = `${API_BASE_URL}/api/form16/download/${id}?pan=${formattedPan}`;
    window.open(url, '_blank');
  };

  return (
    <div className="auth-page theme-record-room" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#0f172a', color: '#f8fafc', fontFamily: 'Outfit, sans-serif' }}>
      {/* Top Navbar */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 2rem', background: 'rgba(30, 41, 59, 0.7)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #334155' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.9rem' }}>
            <ArrowLeft size={16} /> Home
          </button>
        </div>
        <button 
          onClick={() => navigate('/form16/login')} 
          style={{ background: '#3b82f6', color: '#ffffff', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          onMouseOver={(e) => e.target.style.background = '#2563eb'}
          onMouseOut={(e) => e.target.style.background = '#3b82f6'}
        >
          <Lock size={15} /> Admin Login
        </button>
      </header>

      {/* Main Body */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: searched && records.length > 0 ? 'flex-start' : 'center', padding: '2rem 1rem' }}>
        <div style={{ width: '100%', maxWidth: '650px', background: 'rgba(30, 41, 59, 0.4)', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)', backdropFilter: 'blur(15px)' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ display: 'inline-flex', width: '56px', height: '56px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '16px', alignItems: 'center', justifyContents: 'center', marginBottom: '1rem', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '12px' }}>
              <FileText size={32} />
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', background: 'linear-gradient(to right, #60a5fa, #3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: '0.5rem 0' }}>Form-16 Portal</h1>
            <p style={{ color: '#94a3b8', fontSize: '0.95rem', margin: '0' }}>பணியாளர்கள் தங்களது Form-16 கோப்பைப் பதிவிறக்கம் செய்ய இங்கு PAN எண்ணை உள்ளிடவும்</p>
            <p style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '0.25rem' }}>Staff enter your PAN Number below to view, print, or download your Form-16</p>
          </div>

          <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <input
                type="text"
                placeholder="Ex: ABCDE1234F"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
                style={{ width: '100%', padding: '1rem 1rem 1rem 3rem', background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#f8fafc', fontSize: '1.05rem', fontWeight: '600', letterSpacing: '2px', outline: 'none', transition: 'border-color 0.2s' }}
                onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                onBlur={(e) => e.target.style.borderColor = '#334155'}
              />
              <Search className="input-icon" size={18} style={{ position: 'absolute', left: '1.1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            </div>
            <button 
              type="submit" 
              disabled={loading}
              style={{ padding: '0 1.5rem', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem', transition: 'all 0.2s' }}
              onMouseOver={(e) => !loading && (e.target.style.background = '#2563eb')}
              onMouseOut={(e) => !loading && (e.target.style.background = '#3b82f6')}
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : 'Search'}
            </button>
          </form>

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '12px', color: '#fca5a5', fontSize: '0.88rem', marginBottom: '1.5rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {/* Records List */}
          {searched && records.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#f8fafc', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileText size={18} style={{ color: '#3b82f6' }} />
                கிடைக்கப்பெற்ற கோப்புகள் / Available Form-16 Documents:
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {records.map((rec) => (
                  <div key={rec.id} style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '16px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', transition: 'transform 0.2s, border-color 0.2s' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: '1.05rem', fontWeight: '700', color: '#f8fafc', marginBottom: '0.25rem' }}>{rec.employeeName}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', color: '#94a3b8', fontSize: '0.85rem' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <User size={13} /> {rec.employeeCode}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Hash size={13} /> {rec.panNumber}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Calendar size={13} /> FY: <strong>{rec.financialYear}</strong>
                          </span>
                        </div>
                      </div>
                      <span style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '0.25rem 0.6rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: '600' }}>
                        PDF File
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                      <button 
                        onClick={() => handleOpen(rec.id)}
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.6rem 0', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', transition: 'background 0.2s' }}
                        onMouseOver={(e) => e.target.style.background = '#475569'}
                        onMouseOut={(e) => e.target.style.background = '#334155'}
                      >
                        <Eye size={15} /> Open
                      </button>
                      <button 
                        onClick={() => handlePrint(rec.id)}
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.6rem 0', background: '#334155', color: '#f8fafc', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', transition: 'background 0.2s' }}
                        onMouseOver={(e) => e.target.style.background = '#475569'}
                        onMouseOut={(e) => e.target.style.background = '#334155'}
                      >
                        <Printer size={15} /> Print
                      </button>
                      <button 
                        onClick={() => handleDownload(rec.id, rec.fileName)}
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', padding: '0.6rem 0', background: '#3b82f6', color: '#ffffff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600', transition: 'background 0.2s' }}
                        onMouseOver={(e) => e.target.style.background = '#2563eb'}
                        onMouseOut={(e) => e.target.style.background = '#3b82f6'}
                      >
                        <Download size={15} /> Download
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', fontSize: '0.85rem', borderTop: '1px solid #1e293b' }}>
        &copy; {new Date().getFullYear()} Government Hospital Virudhachalam. All rights reserved.
      </footer>
    </div>
  );
};

export default Form16Portal;
