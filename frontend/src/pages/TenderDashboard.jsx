import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Printer, Download, Trash2, History, FileSpreadsheet, 
  FileText, CheckCircle, LogOut, Loader2, ArrowLeft,
  ChevronRight, LayoutDashboard, Database, TrendingUp, Info
} from 'lucide-react';
import './AdminDashboard.css'; // Reuse table and grid dashboard styles

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Predefined Quarters List for reference
const QUARTERS = [
  { quarterId: 1, label: 'Quarter 1 (Oct-Dec 2023)', callDate: '11.09.2023', lastDate: '28.09.2023', openDate: '29.09.2023' },
  { quarterId: 2, label: 'Quarter 2 (Jan-Mar 2024)', callDate: '11.12.2023', lastDate: '28.12.2023', openDate: '29.12.2023' },
  { quarterId: 3, label: 'Quarter 3 (Apr-Jun 2024)', callDate: '11.03.2024', lastDate: '28.03.2024', openDate: '29.03.2024' },
  { quarterId: 4, label: 'Quarter 4 (Jul-Sep 2024)', callDate: '11.06.2024', lastDate: '27.06.2024', openDate: '28.06.2024' },
  { quarterId: 5, label: 'Quarter 5 (Oct-Dec 2024)', callDate: '11.09.2024', lastDate: '27.09.2024', openDate: '30.09.2024' },
  { quarterId: 6, label: 'Quarter 6 (Jan-Mar 2025)', callDate: '11.12.2024', lastDate: '30.12.2024', openDate: '31.12.2024' },
  { quarterId: 7, label: 'Quarter 7 (Apr-Jun 2025)', callDate: '11.03.2025', lastDate: '28.03.2025', openDate: '31.03.2025' },
  { quarterId: 8, label: 'Quarter 8 (Jul-Sep 2025)', callDate: '11.06.2025', lastDate: '27.06.2025', openDate: '30.06.2025' },
  { quarterId: 9, label: 'Quarter 9 (Oct-Dec 2025)', callDate: '11.09.2025', lastDate: '29.09.2025', openDate: '30.09.2025' },
  { quarterId: 10, label: 'Quarter 10 (Jan-Mar 2026)', callDate: '11.12.2025', lastDate: '30.12.2025', openDate: '31.12.2025' },
  { quarterId: 11, label: 'Quarter 11 (Apr-Jun 2026)', callDate: '11.03.2026', lastDate: '27.03.2026', openDate: '30.03.2026' }
];

const TenderDashboard = () => {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [currentWorkflow, setCurrentWorkflow] = useState(null);
  const [activeTab, setActiveTab] = useState('indent'); // indent, call, received, comparative, comparative_proceedings, order
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form Fields State
  const [quarterId, setQuarterId] = useState(11); // Default to Quarter 11
  const [itemName, setItemName] = useState('Dialyzer');
  const [quantity, setQuantity] = useState(100);
  const [baseRate, setBaseRate] = useState(100);
  const [indentDate, setIndentDate] = useState('2026-03-15');
  const [requestedBy, setRequestedBy] = useState('Staff Nurse, Dialysis Unit');
  const [remarks, setRemarks] = useState('Emergency requirement for dialysis ward patients');

  const username = localStorage.getItem('tenderUsername') || 'tender';
  const officerName = localStorage.getItem('tenderName') || 'Tender Officer';

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    const token = localStorage.getItem('tenderToken');
    try {
      const res = await fetch(`${API_BASE_URL}/api/tenders/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setHistory(data.data);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('tenderToken');
    localStorage.removeItem('tenderUsername');
    localStorage.removeItem('tenderRole');
    localStorage.removeItem('tenderName');
    navigate('/tender-login');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!itemName || !quantity || !baseRate || !indentDate || !requestedBy) {
      setErrorMsg('All fields marked * are required / அனைத்து கட்டாயப் புலன்களையும் நிரப்பவும்.');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    const token = localStorage.getItem('tenderToken');
    try {
      const res = await fetch(`${API_BASE_URL}/api/tenders/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          quarterId,
          itemName,
          quantity,
          baseRate,
          indentDate,
          requestedBy,
          remarks,
          unitName: 'Dialysis Unit'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg('விலைப்புள்ளி ஆவணங்கள் வெற்றிகரமாக உருவாக்கப்பட்டது! / Documents generated successfully!');
        setCurrentWorkflow(data);
        fetchHistory();
      } else {
        setErrorMsg(data.message || 'Workflow generation failed.');
      }
    } catch (err) {
      setErrorMsg('Failed to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDetails = async (indentId) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    const token = localStorage.getItem('tenderToken');
    try {
      const res = await fetch(`${API_BASE_URL}/api/tenders/detail/${indentId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCurrentWorkflow(data);
        // Load details back to input form fields
        setQuarterId(data.indent.quarterId);
        setItemName(data.indent.itemName);
        setQuantity(data.indent.quantity);
        setIndentDate(data.indent.indentDate);
        setRequestedBy(data.indent.requestedBy);
        setRemarks(data.indent.remarks);
        
        // Find base rate from quotations (the lowest rate is the first quote)
        if (data.quotations && data.quotations.length > 0) {
          setBaseRate(data.quotations[0].rate);
        }
      } else {
        setErrorMsg('Failed to load workflow details.');
      }
    } catch (err) {
      setErrorMsg('Server connection failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e, indentId) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this workflow?")) return;
    
    const token = localStorage.getItem('tenderToken');
    try {
      const res = await fetch(`${API_BASE_URL}/api/tenders/delete/${indentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (currentWorkflow && currentWorkflow.indent.indentId === indentId) {
          setCurrentWorkflow(null);
        }
        setSuccessMsg('ஆவணம் வெற்றிகரமாக நீக்கப்பட்டது / Workflow deleted successfully.');
        fetchHistory();
      } else {
        setErrorMsg(data.message || 'Delete failed.');
      }
    } catch (err) {
      setErrorMsg('Server connection failed.');
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`; // Convert yyyy-mm-dd to dd.mm.yyyy
    return dateStr;
  };

  const exportToCSV = () => {
    if (!currentWorkflow) return;
    const { indent, quotations } = currentWorkflow;
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Comparative Statement for Dialysis Unit Supplies\n";
    csvContent += `Rc.No: ${indent.indentId}/GHV/2026\n\n`;
    
    // Headers
    csvContent += "Item,Quantity,ABC Medical,XYZ Healthcare,Medisagar,Dialysis Care,SR Traders,Lowest\n";
    
    // Values
    const rates = quotations.map(q => q.rate);
    csvContent += `"${indent.itemName}",${indent.quantity},${rates[0]},${rates[1]},${rates[2]},${rates[3]},${rates[4]},ABC Medical (${rates[0]})\n`;
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Comparative_Statement_Indent_${indent.indentId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const printSingle = () => {
    document.body.classList.add('printing-tender-active');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-tender-active');
    }, 600);
  };

  const getQuarterDetails = (id) => {
    return QUARTERS.find(q => q.quarterId === id) || QUARTERS[10];
  };

  // Setup dynamic content based on loaded workflow
  const renderIndentRequestDraft = () => {
    if (!currentWorkflow) return null;
    const { indent } = currentWorkflow;
    return (
      <div className="printable-page a4-sheet">
        <div className="letterhead text-center">
          <h2>GOVERNMENT HOSPITAL VIRUDHACHALAM</h2>
          <h3>DIALYSIS UNIT</h3>
          <p>Virudhachalam, Cuddalore District, Tamil Nadu</p>
        </div>
        <hr className="header-divider" />
        
        <div className="flex-between">
          <div><strong>From</strong><br />
            Ward Staff Nurse,<br />
            Dialysis Unit,<br />
            Government Hospital,<br />
            Virudhachalam.
          </div>
          <div className="text-right">
            <strong>Date:</strong> {formatDate(indent.indentDate)}
          </div>
        </div>
        
        <div className="margin-top-md">
          <strong>To</strong><br />
          The Superintendent,<br />
          Government Hospital,<br />
          Virudhachalam.
        </div>

        <div className="letter-subject margin-top-md">
          <p><strong>பொருள்:</strong> டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்கள் – தேவைப்பட்டியல் அனுப்புதல் – தொடர்பாக.</p>
        </div>

        <div className="letter-body margin-top-sm">
          <p>டயாலிசிஸ் யூனிட்டில் நோயாளிகளின் சிகிச்சைக்குத் தேவையான கீழ்க்கண்ட பொருட்கள் அவசரமாக தேவைப்படுகின்றன. எனவே தேவையான நடவடிக்கை எடுத்து கொள்முதல் செய்யுமாறு கேட்டுக்கொள்ளப்படுகிறது.</p>
        </div>

        <table className="printable-table margin-top-sm">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>S.No</th>
              <th style={{ width: '40%' }}>Item Name (பொருளின் பெயர்)</th>
              <th style={{ width: '20%' }}>Quantity (அளவு)</th>
              <th style={{ width: '30%' }}>Remarks (குறிப்புகள்)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><strong>{indent.itemName}</strong></td>
              <td>{indent.quantity} Nos</td>
              <td>{indent.remarks || 'Emergency Dialysis Ward Need'}</td>
            </tr>
          </tbody>
        </table>

        <div className="letter-closing text-right margin-top-lg">
          <p>உங்களது உண்மையுள்ள,</p>
          <br /><br />
          <p><strong>({indent.requestedBy})</strong><br />Ward Staff Nurse</p>
        </div>
      </div>
    );
  };

  const renderQuotationCallDrafts = () => {
    if (!currentWorkflow) return null;
    const { indent, quarter, quotations } = currentWorkflow;
    
    return (
      <div className="printable-quotations-container">
        {quotations.map((q, idx) => (
          <div key={q.quoteId} className="printable-page a4-sheet quote-call-page">
            <div className="letterhead text-center">
              <h2>OFFICE OF THE SUPERINTENDENT</h2>
              <h3>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h3>
              <p>Email: supdt.ghvdm@tn.gov.in | Phone: 04143-230234</p>
            </div>
            <hr className="header-divider" />

            <div className="flex-between">
              <div><strong>Rc.No: {indent.indentId}/GHV/2026</strong></div>
              <div><strong>Date:</strong> {getQuarterDetails(indent.quarterId).callDate}</div>
            </div>

            <div className="margin-top-md">
              <strong>To</strong><br />
              <strong>{q.vendor.companyName}</strong>,<br />
              {q.vendor.address}.<br />
              Phone: {q.vendor.contact}
            </div>

            <div className="letter-subject margin-top-md">
              <p><strong>பொருள்:</strong> டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்களுக்கு விலைப்புள்ளி கோருதல்.</p>
            </div>

            <div className="letter-body margin-top-sm">
              <p>தங்கள் நிறுவனத்திடமிருந்து கீழ்க்கண்ட பொருட்களுக்கு முத்திரையிட்ட விலைப்புள்ளி (Sealed Quotations) வழங்குமாறு கேட்டுக்கொள்ளப்படுகிறது.</p>
            </div>

            <table className="printable-table margin-top-sm">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>S.No</th>
                  <th style={{ width: '50%' }}>Item Description (பொருளின் விபரம்)</th>
                  <th style={{ width: '20%' }}>Quantity Required</th>
                  <th style={{ width: '20%' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1</td>
                  <td><strong>{indent.itemName}</strong></td>
                  <td>{indent.quantity} Nos</td>
                  <td>As per hospital standards</td>
                </tr>
              </tbody>
            </table>

            <div className="margin-top-md font-sm">
              <p><strong>விலைப்புள்ளி சமர்ப்பிக்க கடைசி நாள் (Last Date):</strong> {getQuarterDetails(indent.quarterId).lastDate} (மாலை 5:00 மணிக்குள்)</p>
              <p><strong>விலைப்புள்ளி திறக்கும் நாள் (Open Date):</strong> {getQuarterDetails(indent.quarterId).openDate} (முற்பகல் 11:00 மணியளவில்)</p>
            </div>

            <div className="letter-closing text-right margin-top-lg">
              <p>உங்களது உண்மையுள்ள,</p>
              <br /><br />
              <p><strong>Superintendent</strong><br />Government Hospital, Virudhachalam</p>
            </div>
            
            {idx < 4 && <div className="print-page-break" />}
          </div>
        ))}
      </div>
    );
  };

  const renderQuotationReceivedProceedings = () => {
    if (!currentWorkflow) return null;
    const { indent, quotations } = currentWorkflow;
    return (
      <div className="printable-page a4-sheet">
        <div className="letterhead text-center">
          <h2>OFFICE OF THE SUPERINTENDENT</h2>
          <h3>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h3>
        </div>
        <hr className="header-divider" />

        <div className="flex-between">
          <div><strong>Rc.No: {indent.indentId}/GHV/2026</strong></div>
          <div><strong>Date:</strong> {getQuarterDetails(indent.quarterId).lastDate}</div>
        </div>

        <div className="letter-subject margin-top-md">
          <p><strong>பொருள்:</strong> டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்களுக்கு விலைப்புள்ளிகள் பெறப்பட்டமை – பதிவு செய்தல்.</p>
        </div>

        <div className="letter-body margin-top-sm">
          <p>மேற்கண்ட டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்களுக்கு மொத்தம் 5 அங்கீகரிக்கப்பட்ட நிறுவனங்களிடமிருந்து விலைப்புள்ளிகள் பெறப்பட்டு பாதுகாப்பாக வைக்கப்பட்டுள்ளன.</p>
          
          <p className="margin-top-sm"><strong>விலைப்புள்ளிகள் பெறப்பட்ட நிறுவனங்களின் விபரம்:</strong></p>
          <ol style={{ paddingLeft: '1.5rem', lineHeight: '2' }}>
            {quotations.map(q => (
              <li key={q.quoteId}>
                <strong>{q.vendor.companyName}</strong> - {q.vendor.address} (Received Date: {formatDate(q.dateReceived)})
              </li>
            ))}
          </ol>
        </div>

        <div className="letter-closing text-right margin-top-lg">
          <p><strong>Superintendent</strong><br />Government Hospital, Virudhachalam</p>
        </div>
      </div>
    );
  };

  const renderComparativeStatement = () => {
    if (!currentWorkflow) return null;
    const { indent, quotations } = currentWorkflow;
    
    // Sort quotes as rates: lowest (first) to highest
    const ratesMap = {};
    quotations.forEach(q => {
      ratesMap[q.vendor.companyName] = q.rate;
    });

    return (
      <div className="printable-page a4-sheet" style={{ width: '297mm', minHeight: '210mm', padding: '15mm' }}> {/* Landscape style in print */}
        <div className="letterhead text-center">
          <h2>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h2>
          <h3>COMPARATIVE STATEMENT FOR DIALYSIS UNIT SUPPLIES</h3>
          <p><strong>Rc.No: {indent.indentId}/GHV/2026</strong> | <strong>Date:</strong> {getQuarterDetails(indent.quarterId).openDate}</p>
        </div>
        <hr className="header-divider" />

        <table className="printable-table cs-table margin-top-md text-center">
          <thead>
            <tr>
              <th style={{ width: '15%' }}>Item Name</th>
              <th style={{ width: '10%' }}>Quantity</th>
              <th style={{ width: '13%' }}>ABC Medical</th>
              <th style={{ width: '13%' }}>XYZ Healthcare</th>
              <th style={{ width: '13%' }}>Medisagar</th>
              <th style={{ width: '13%' }}>Dialysis Care</th>
              <th style={{ width: '13%' }}>SR Traders</th>
              <th style={{ width: '10%' }}>Lowest Rate (L1)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>{indent.itemName}</strong></td>
              <td>{indent.quantity} Nos</td>
              <td style={{ backgroundColor: '#f0fdf4', fontWeight: 'bold' }}>₹{ratesMap["ABC Medical"]}</td>
              <td>₹{ratesMap["XYZ Healthcare"]}</td>
              <td>₹{ratesMap["Medisagar"]}</td>
              <td>₹{ratesMap["Dialysis Care"]}</td>
              <td>₹{ratesMap["SR Traders"]}</td>
              <td style={{ backgroundColor: '#dcfce7', fontWeight: 'bold', color: '#166534' }}>
                ABC Medical (₹{ratesMap["ABC Medical"]})
              </td>
            </tr>
          </tbody>
        </table>

        <div className="margin-top-md font-sm">
          <p><strong>முடிவு (Conclusion):</strong> ஒப்பீடு செய்யப்பட்டதில் <strong>ABC Medical</strong> நிறுவனம் குறைந்தபட்ச தொகையான ₹{ratesMap["ABC Medical"]} ஒரு யூனிட்டிற்கு வழங்கியதால், அந்நிறுவனம் குறைந்த விலை வழங்கிய <strong>L1</strong> நிறுவனமாக தேர்வு செய்யப்படுகிறது.</p>
        </div>

        <div className="flex-between margin-top-lg" style={{ marginTop: '5rem' }}>
          <div>
            <p>___________________</p>
            <p><strong>Head Clerk</strong></p>
          </div>
          <div>
            <p>___________________</p>
            <p><strong>Office Superintendent / AO</strong></p>
          </div>
          <div>
            <p>___________________</p>
            <p><strong>Superintendent</strong></p>
          </div>
        </div>
      </div>
    );
  };

  const renderComparativeStatementProceedings = () => {
    if (!currentWorkflow) return null;
    const { indent, quotations } = currentWorkflow;
    
    // find ABC Medical rate
    const abcQuote = quotations.find(q => q.vendor.companyName === 'ABC Medical');
    const rate = abcQuote ? abcQuote.rate : 100;

    return (
      <div className="printable-page a4-sheet">
        <div className="letterhead text-center">
          <h2>OFFICE OF THE SUPERINTENDENT</h2>
          <h3>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h3>
        </div>
        <hr className="header-divider" />

        <div className="flex-between">
          <div><strong>Rc.No: {indent.indentId}/GHV/2026</strong></div>
          <div><strong>Date:</strong> {getQuarterDetails(indent.quarterId).openDate}</div>
        </div>

        <div className="letter-subject margin-top-md">
          <p><strong>பொருள்:</strong> டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்கள் – ஒப்பீட்டு அறிக்கை தயாரித்தல் – தொடர்பாக.</p>
        </div>

        <div className="letter-body margin-top-sm">
          <p>டயாலிசிஸ் யூனிட்டிற்குத் தேவையான <strong>{indent.itemName}</strong> (அளவு: {indent.quantity} Nos) கொள்முதல் செய்ய கோரப்பட்ட விலைப்புள்ளிகள் ஒப்பீடு செய்யப்பட்டதில் <strong>ABC Medical</strong> நிறுவனம் குறைந்த விலையான ₹{rate} ஐ வழங்கியிருப்பது கண்டறியப்பட்டது.</p>
          
          <p className="margin-top-sm">எனவே, ஒப்பீட்டு அறிக்கையின்படி குறைந்த விலை வழங்கிய அந்நிறுவனத்திற்கு கொள்முதல் ஆணை (Supply Order) வழங்க தீர்மானிக்கப்பட்டு, இத்துடன் ஆணை பிறப்பிக்கப்படுகிறது.</p>
        </div>

        <div className="letter-closing text-right margin-top-lg">
          <p><strong>Superintendent</strong><br />Government Hospital, Virudhachalam</p>
        </div>
      </div>
    );
  };

  const renderSupplyOrderDraft = () => {
    if (!currentWorkflow) return null;
    const { indent, supplyOrder } = currentWorkflow;
    return (
      <div className="printable-page a4-sheet">
        <div className="letterhead text-center">
          <h2>OFFICE OF THE SUPERINTENDENT</h2>
          <h3>GOVERNMENT HOSPITAL, VIRUDHACHALAM</h3>
          <p>Email: supdt.ghvdm@tn.gov.in | Phone: 04143-230234</p>
        </div>
        <hr className="header-divider" />

        <div className="flex-between">
          <div><strong>Rc.No: {indent.indentId}/GHV/2026</strong></div>
          <div><strong>Date:</strong> {formatDate(supplyOrder.orderDate)}</div>
        </div>

        <div className="margin-top-md">
          <strong>To</strong><br />
          <strong>{supplyOrder.vendor.companyName}</strong>,<br />
          {supplyOrder.vendor.address}.
        </div>

        <div className="letter-subject margin-top-md">
          <p><strong>பொருள்:</strong> டயாலிசிஸ் யூனிட்டிற்குத் தேவையான பொருட்கள் வழங்குதல் – வழங்கல் ஆணை (Supply Order).</p>
        </div>

        <div className="letter-body margin-top-sm">
          <p>ஒப்பீட்டு அறிக்கையின்படி குறைந்த விலை வழங்கிய தங்களுக்கு கீழ்க்கண்ட பொருட்களை வழங்க ஆணையிடப்படுகிறது. இவ்வாணையைப் பெற்ற 15 தினங்களுக்குள் மருத்துவமனை டயாலிசிஸ் யூனிட்டிற்கு பொருட்களை வழங்கி இரசீது சமர்ப்பிக்குமாறு கேட்டுக்கொள்ளப்படுகிறது.</p>
        </div>

        <table className="printable-table margin-top-sm">
          <thead>
            <tr>
              <th style={{ width: '10%' }}>S.No</th>
              <th style={{ width: '40%' }}>Item Description</th>
              <th style={{ width: '15%' }}>Qty</th>
              <th style={{ width: '15%' }}>Rate (₹)</th>
              <th style={{ width: '20%' }}>Total Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><strong>{indent.itemName}</strong></td>
              <td>{indent.quantity} Nos</td>
              <td>₹{supplyOrder.amount / indent.quantity}</td>
              <td style={{ fontWeight: 'bold' }}>₹{supplyOrder.amount}</td>
            </tr>
            <tr>
              <td colSpan="4" className="text-right"><strong>Grand Total:</strong></td>
              <td style={{ fontWeight: 'bold', backgroundColor: '#f8fafc' }}>₹{supplyOrder.amount}</td>
            </tr>
          </tbody>
        </table>

        <div className="margin-top-md">
          <p><strong>Terms:</strong> Standard hospital quality check will be performed upon delivery.</p>
        </div>

        <div className="letter-closing text-right margin-top-lg">
          <p>உங்களது உண்மையுள்ள,</p>
          <br /><br />
          <p><strong>Superintendent</strong><br />Government Hospital, Virudhachalam</p>
        </div>
      </div>
    );
  };

  const renderActiveDraft = () => {
    switch (activeTab) {
      case 'indent': return renderIndentRequestDraft();
      case 'call': return renderQuotationCallDrafts();
      case 'received': return renderQuotationReceivedProceedings();
      case 'comparative': return renderComparativeStatement();
      case 'comparative_proceedings': return renderComparativeStatementProceedings();
      case 'order': return renderSupplyOrderDraft();
      default: return null;
    }
  };

  return (
    <div className="dashboard-container theme-record-room">
      
      {/* ── Main Dashboard Header ── */}
      <header className="dashboard-header flex-between glass-panel" style={{ padding: '1rem 2rem', marginBottom: '2rem' }}>
        <div className="logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <LayoutDashboard size={24} style={{ color: 'var(--theme-color)' }} />
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0 }}>GOVERNMENT HOSPITAL VIRUDHACHALAM</h1>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>Quotation Management Software (Dialysis Unit)</p>
          </div>
        </div>
        <div className="user-profile flex-between" style={{ gap: '1.5rem' }}>
          <div className="text-right">
            <span style={{ display: 'block', fontSize: '0.875rem', fontWeight: '700' }}>{officerName}</span>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Role: {username.toUpperCase()}</span>
          </div>
          <button className="btn btn-outline flex-between" style={{ gap: '0.5rem', color: '#ef4444' }} onClick={handleLogout}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </header>

      {/* ── Outer Page Layout ── */}
      <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr 2.5fr', gap: '2rem', alignItems: 'start' }}>
        
        {/* ── Left Sidebar (Form Inputs & History) ── */}
        <aside className="sidebar-container" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* New Indent Form Card */}
          <div className="glass-card card-form" style={{ padding: '1.5rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Database size={18} style={{ color: 'var(--theme-color)' }} />
              Create Indent Workflow
            </h2>
            
            <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              
              <div className="form-group-custom">
                <label>Quarter / கால அட்டவணை *</label>
                <select 
                  value={quarterId} 
                  onChange={e => setQuarterId(parseInt(e.target.value))}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                >
                  {QUARTERS.map(q => (
                    <option key={q.quarterId} value={q.quarterId}>{q.label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group-custom">
                <label>Item Name / பொருளின் பெயர் *</label>
                <input 
                  type="text" 
                  value={itemName} 
                  onChange={e => setItemName(e.target.value)}
                  placeholder="e.g. Dialyzer, Tubing, Bloodlines"
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                  required
                />
              </div>

              <div className="form-group-custom" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label>Quantity / அளவு *</label>
                  <input 
                    type="number" 
                    value={quantity} 
                    onChange={e => setQuantity(parseInt(e.target.value))}
                    min="1"
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                    required
                  />
                </div>
                <div>
                  <label>Base Rate / விலை (₹) *</label>
                  <input 
                    type="number" 
                    value={baseRate} 
                    onChange={e => setBaseRate(parseFloat(e.target.value))}
                    min="1"
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                    required
                  />
                </div>
              </div>

              <div className="form-group-custom">
                <label>Indent Date / தேவைப்பட்டியல் தேதி *</label>
                <input 
                  type="date" 
                  value={indentDate} 
                  onChange={e => setIndentDate(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                  required
                />
              </div>

              <div className="form-group-custom">
                <label>Requested By / கோருபவர் *</label>
                <input 
                  type="text" 
                  value={requestedBy} 
                  onChange={e => setRequestedBy(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                  required
                />
              </div>

              <div className="form-group-custom">
                <label>Remarks / குறிப்புகள்</label>
                <input 
                  type="text" 
                  value={remarks} 
                  onChange={e => setRemarks(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1' }}
                />
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', marginTop: '0.5rem' }}
                disabled={loading}
              >
                {loading ? <><Loader2 size={16} className="spin" /> Generating…</> : 'Generate Workflow (ஒரே கிளிக்)'}
              </button>
            </form>
          </div>

          {/* Past History Sidebar Card */}
          <div className="glass-card card-history" style={{ padding: '1.5rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <History size={18} style={{ color: 'var(--theme-color)' }} />
              Past Indents History
            </h2>
            {historyLoading ? (
              <div className="text-center" style={{ padding: '2rem 0' }}><Loader2 size={24} className="spin" /></div>
            ) : history.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.875rem', textAlign: 'center', padding: '1rem 0' }}>No indents generated yet.</p>
            ) : (
              <ul className="history-list" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {history.map(item => (
                  <li 
                    key={item.indentId}
                    onClick={() => handleLoadDetails(item.indentId)}
                    className={`history-item glass-panel ${currentWorkflow && currentWorkflow.indent.indentId === item.indentId ? 'active-history' : ''}`}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '0.5rem',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'between',
                      alignItems: 'center',
                      border: '1px solid #e2e8f0',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: '0.875rem', display: 'block' }}>ID: #{item.indentId} - {item.itemName}</strong>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Qty: {item.quantity} · Date: {formatDate(item.indentDate)}</span>
                    </div>
                    <button 
                      className="btn-icon" 
                      onClick={(e) => handleDelete(e, item.indentId)} 
                      style={{ padding: '0.25rem', color: '#ef4444', border: 'none', background: 'transparent', cursor: 'pointer' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* ── Right Content Panel (Tabbed Viewer) ── */}
        <main className="content-container flex-column" style={{ gap: '1.5rem' }}>
          
          {/* Top Feedback Messages */}
          {errorMsg && <div className="alert alert-danger" style={{ padding: '0.75rem 1.25rem', borderRadius: '0.5rem', backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' }}>{errorMsg}</div>}
          {successMsg && <div className="alert alert-success" style={{ padding: '0.75rem 1.25rem', borderRadius: '0.5rem', backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac' }}>{successMsg}</div>}

          {!currentWorkflow ? (
            <div className="glass-card flex-center text-center" style={{ padding: '6rem 2rem', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ background: '#f1f5f9', padding: '1.5rem', borderRadius: '50%' }}>
                <FileText size={48} style={{ color: '#94a3b8' }} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.5rem' }}>No Document Loaded</h3>
                <p style={{ color: '#64748b', maxWidth: '400px', margin: '0 auto' }}>Enter details in the left form and generate, or choose an indent from the history list to load all printable drafts.</p>
              </div>
            </div>
          ) : (
            <>
              {/* Document Tab Switcher */}
              <div className="glass-panel" style={{ padding: '0.5rem', borderRadius: '0.75rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button 
                    onClick={() => setActiveTab('indent')} 
                    className={`tab-btn btn ${activeTab === 'indent' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    1. 📋 Ward Indent
                  </button>
                  <button 
                    onClick={() => setActiveTab('call')} 
                    className={`tab-btn btn ${activeTab === 'call' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    2. 📨 Quote Calls
                  </button>
                  <button 
                    onClick={() => setActiveTab('received')} 
                    className={`tab-btn btn ${activeTab === 'received' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    3. 📁 Quotes Record
                  </button>
                  <button 
                    onClick={() => setActiveTab('comparative')} 
                    className={`tab-btn btn ${activeTab === 'comparative' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    4. 📊 Comparative Statement
                  </button>
                  <button 
                    onClick={() => setActiveTab('comparative_proceedings')} 
                    className={`tab-btn btn ${activeTab === 'comparative_proceedings' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    5. 📜 CS Proceedings
                  </button>
                  <button 
                    onClick={() => setActiveTab('order')} 
                    className={`tab-btn btn ${activeTab === 'order' ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem' }}
                  >
                    6. 🛒 Supply Order
                  </button>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex-between">
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button className="btn btn-outline flex-between" style={{ gap: '0.5rem' }} onClick={printSingle}>
                    <Printer size={16} /> Print Current Draft
                  </button>
                  {activeTab === 'comparative' && (
                    <button className="btn btn-outline flex-between" style={{ gap: '0.5rem' }} onClick={exportToCSV}>
                      <FileSpreadsheet size={16} /> Export to Excel
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '0.875rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Info size={16} /> Use Ctrl+P to print full A4 formats.
                </div>
              </div>

              {/* Document Display Area */}
              <div id="printable-area" className="document-paper-container">
                {renderActiveDraft()}
              </div>
            </>
          )}
        </main>
      </div>

      {/* ── Custom CSS for Printable A4 Sheet Styles ── */}
      <style>{`
        .document-paper-container {
          display: flex;
          justify-content: center;
          align-items: center;
          width: 100%;
          background: #f8fafc;
          padding: 2rem 0;
          border-radius: 0.75rem;
          border: 1px dashed #cbd5e1;
        }

        .a4-sheet {
          background: #ffffff;
          width: 210mm;
          min-height: 297mm;
          padding: 20mm;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
          border: 1px solid #e2e8f0;
          border-radius: 0.25rem;
          font-family: 'Times New Roman', Times, serif;
          font-size: 14pt;
          line-height: 1.6;
          color: #000000;
          box-sizing: border-box;
        }

        .letterhead h2 {
          font-family: 'Arial', sans-serif;
          font-size: 18pt;
          font-weight: 800;
          margin: 0;
          color: #1e3a8a;
        }

        .letterhead h3 {
          font-size: 15pt;
          font-weight: 700;
          margin: 0.25rem 0 0 0;
          letter-spacing: 0.05em;
        }

        .letterhead p {
          font-size: 11pt;
          margin: 0.25rem 0 0 0;
          color: #475569;
        }

        .header-divider {
          border: 0;
          height: 2px;
          background: #000000;
          margin: 1rem 0 1.5rem 0;
        }

        .margin-top-sm {
          margin-top: 1rem;
        }

        .margin-top-md {
          margin-top: 2rem;
        }

        .margin-top-lg {
          margin-top: 4rem;
        }

        .letter-subject {
          background: #f8fafc;
          padding: 0.75rem 1rem;
          border-left: 4px solid #1e3a8a;
          margin-bottom: 1.5rem;
        }

        .letter-subject p {
          margin: 0;
          font-weight: bold;
        }

        .printable-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 1.5rem;
          font-size: 12pt;
        }

        .printable-table th, .printable-table td {
          border: 1px solid #000000;
          padding: 0.75rem;
          text-align: left;
        }

        .printable-table th {
          background-color: #f1f5f9;
          font-weight: bold;
        }

        .cs-table th, .cs-table td {
          padding: 0.5rem;
          font-size: 10pt;
        }

        .text-center {
          text-align: center;
        }

        .text-right {
          text-align: right;
        }

        .flex-between {
          display: flex;
          justify-content: space-between;
          align-items: start;
        }

        .active-history {
          border-color: var(--theme-color) !important;
          background-color: #f0fdf4 !important;
          box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2);
        }

        .history-item:hover {
          background-color: #f8fafc;
        }

        .print-page-break {
          display: none;
        }

        /* ── Print Media Query Configuration ── */
        @media print {
          body.printing-tender-active * {
            visibility: hidden;
            background: none !important;
            box-shadow: none !important;
          }
          
          body.printing-tender-active #printable-area, 
          body.printing-tender-active #printable-area * {
            visibility: visible;
          }

          #printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0 !important;
            border: none !important;
            background: #ffffff !important;
          }

          .a4-sheet {
            box-shadow: none !important;
            border: none !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 10mm !important;
          }

          .print-page-break {
            display: block;
            page-break-after: always;
            height: 0;
            border: 0;
          }
          
          .quote-call-page {
            page-break-after: always;
          }
        }
      `}</style>
    </div>
  );
};

export default TenderDashboard;
