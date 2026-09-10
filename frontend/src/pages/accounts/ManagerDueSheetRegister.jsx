import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileSpreadsheet, 
  Layers, 
  MapPin, 
  Plus, 
  Trash2, 
  Save, 
  Download, 
  Printer, 
  Search, 
  CheckCircle, 
  AlertCircle, 
  ArrowDown, 
  ExternalLink, 
  RefreshCw,
  Edit2,
  X,
  FileText,
  Calendar,
  Building,
  CreditCard,
  CheckSquare,
  Receipt,
  ArrowLeft,
  Lock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './ManagerDueSheetRegister.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

// Default initial data exactly replicating user screenshots 1 and 2
const INITIAL_DUE_SHEETS = [
  {
    id: 4,
    dueSheetNo: 'DS-0004',
    receivedPayment: 'Payment',
    invoiceStatus: 'Pending',
    entryDate: '2026-09-01',
    referenceType: 'Cheque',
    referenceNumber: '456123',
    details: 'sangubalan',
    transferMode: 'BANK',
    expenditureAmount: 60000,
    employeeName: 'sangubalan',
    employeeCode: 'EMP-1042',
    designation: 'Staff',
    department: 'Printing / Store',
    invoices: [
      {
        id: 'inv-41',
        companyName: 'Printing machine',
        invoiceDate: '2026-09-02',
        invoiceNo: '12',
        invoiceAmount: 10000,
        balance: 50000
      },
      {
        id: 'inv-42',
        companyName: 'jothi paper store virudhachalam',
        invoiceDate: '2026-09-03',
        invoiceNo: '13',
        invoiceAmount: 20000,
        balance: 30000
      },
      {
        id: 'inv-43',
        companyName: 'jothi paper store virudhachalam',
        invoiceDate: '2026-09-03',
        invoiceNo: '14',
        invoiceAmount: 30000,
        balance: 0
      }
    ],
    adjustedDate: '2026-09-01',
    amountReceivedFrom: 60000,
    referenceScheme: 'CMCHIS',
    remarks: 'Payment advance recorded',
    finalStatus: 'Pending'
  },
  {
    id: 1,
    dueSheetNo: 'DS-0001',
    receivedPayment: 'Payment',
    invoiceStatus: 'changed invoice',
    entryDate: '2026-01-01',
    referenceType: 'Cheque',
    referenceNumber: '456123',
    details: 'Printing machine',
    transferMode: 'BANK',
    expenditureAmount: 50000,
    employeeName: 'Sangu balan',
    employeeCode: 'EMP-1042',
    designation: 'Staff',
    department: 'Printing / Store',
    invoices: [
      {
        id: 'inv-1',
        companyName: 'Printer care Virudhachalam',
        invoiceDate: '2026-08-01',
        invoiceNo: '142',
        invoiceAmount: 15000,
        balance: 20000
      },
      {
        id: 'inv-2',
        companyName: 'Velan Computer',
        invoiceDate: '2026-08-01',
        invoiceNo: '143',
        invoiceAmount: 10000,
        balance: 0
      }
    ],
    adjustedDate: '2026-09-01',
    amountReceivedFrom: 35000,
    referenceScheme: 'CMCHIS',
    remarks: 'Received from CMCHIS',
    finalStatus: 'Partially Adjusted'
  },
  {
    id: 2,
    dueSheetNo: 'DS-0002',
    receivedPayment: 'Payment',
    invoiceStatus: 'Invoice received',
    entryDate: '2026-01-05',
    referenceType: 'Cash',
    referenceNumber: '-',
    details: 'Computer purchase',
    transferMode: 'CASH',
    expenditureAmount: 35000,
    employeeName: 'Ramesh Kumar',
    employeeCode: 'EMP-1088',
    designation: 'Assistant',
    department: 'IT / Computer',
    invoices: [
      {
        id: 'inv-3',
        companyName: 'Welan computer virudhachalam',
        invoiceDate: '2026-08-01',
        invoiceNo: '143',
        invoiceAmount: 25000,
        balance: 0
      }
    ],
    adjustedDate: '2026-09-10',
    amountReceivedFrom: 35000,
    referenceScheme: 'IFHRMS',
    remarks: 'Received from IFHRMS',
    finalStatus: 'Closed'
  },
  {
    id: 3,
    dueSheetNo: 'DS-0003',
    receivedPayment: 'Payment',
    invoiceStatus: 'Pending',
    entryDate: '2026-01-10',
    referenceType: 'Transfer',
    referenceNumber: 'TRF789',
    details: 'Stationery advance',
    transferMode: 'ONLINE',
    expenditureAmount: 25000,
    employeeName: 'Murugan K',
    employeeCode: 'EMP-1102',
    designation: 'Store Keeper',
    department: 'General Store',
    invoices: [
      {
        id: 'inv-4',
        companyName: 'Senthil paper store virudhachalam',
        invoiceDate: 'PENDING',
        invoiceNo: '145',
        invoiceAmount: 10000,
        balance: 10000
      }
    ],
    adjustedDate: '2026-09-15',
    amountReceivedFrom: 10000,
    referenceScheme: 'NQAS',
    remarks: 'Received from NQAS',
    finalStatus: 'Partially Adjusted'
  }
];

// Calculate running voucher balance (வவுச்சர் நிலுவை) for an array of invoice rows given advance amount
const calculateRunningVoucherBalance = (invoiceList, advanceAmount) => {
  let running = parseFloat(advanceAmount || 0);
  return (invoiceList || []).map(inv => {
    const invAmt = parseFloat(inv.invoiceAmount || 0);
    running = Math.max(0, running - invAmt);
    return {
      ...inv,
      invoiceAmount: inv.invoiceAmount !== undefined ? inv.invoiceAmount : '',
      balance: running
    };
  });
};

// Format Indian currency as whole integer (No decimals allowed: 60000 instead of 60000.06)
const formatCurrency = (val) => {
  if (val === undefined || val === null || val === '') return '0';
  const num = Math.round(parseFloat(val) || 0);
  return num.toLocaleString('en-IN');
};

const LOCAL_STORAGE_KEY = 'petty_cash_temporary_advance_data_v3';

const ManagerDueSheetRegister = () => {
  const navigate = useNavigate();

  // Navigation View: 'register' (Screenshot 1) | 'inputs' (Screenshot 2) | 'planMap'
  const [activeView, setActiveView] = useState('register');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [dueSheets, setDueSheets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal State for Invoice Map
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [activeModalDueSheet, setActiveModalDueSheet] = useState(null);

  // Modal State for Cash Advance Form (Printable Voucher)
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [voucherData, setVoucherData] = useState({
    date: new Date().toISOString().split('T')[0],
    name: 'Sangu balan',
    employeeCode: 'EMP-1042',
    designation: 'Staff',
    department: 'Printing / Store',
    requestedAmount: '50,000',
    purposeOfCashAdvance: 'Printing machine procurement advance',
    monthly: '2',
    monthlyAmount: '25,000',
    startedFrom: '01.02.2026',
    upTo: '01.04.2026',
    others: 'NIL'
  });

  // 1st Input State (Payment Entry)
  const [stage1Form, setStage1Form] = useState({
    receivedPayment: 'Payment',
    invoiceStatus: 'Invoice received',
    entryDate: new Date().toISOString().split('T')[0],
    referenceType: 'Cheque',
    referenceNumber: '',
    details: '',
    transferMode: 'BANK',
    paymentAmount: '',
    employeeName: '',
    employeeCode: '',
    designation: '',
    department: ''
  });

  // 2nd Input State (Selected DS for multi-row invoices)
  const [selectedDsForStage2, setSelectedDsForStage2] = useState('');
  const [stage2Invoices, setStage2Invoices] = useState([]);

  // 3rd Input State (Settlement)
  const [selectedDsForStage3, setSelectedDsForStage3] = useState('');
  const [stage3Invoices, setStage3Invoices] = useState([]);
  const [stage3Form, setStage3Form] = useState({
    adjustedDate: new Date().toISOString().split('T')[0],
    amountReceivedFrom: '',
    referenceScheme: 'CMCHIS',
    remarks: 'Received from CMCHIS',
    finalStatus: 'Partially Adjusted'
  });

  // Auto-calculated Next Due Sheet Number (e.g. DS-0004)
  const nextDueSheetNo = useMemo(() => {
    if (!dueSheets || dueSheets.length === 0) return 'DS-0001';
    let maxNum = 0;
    dueSheets.forEach(ds => {
      if (ds.dueSheetNo && typeof ds.dueSheetNo === 'string') {
        const match = ds.dueSheetNo.match(/DS-(\d+)/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    });
    return `DS-${String(maxNum + 1).padStart(4, '0')}`;
  }, [dueSheets]);

  // Load Initial Data
  useEffect(() => {
    loadDueSheets();
  }, []);

  const loadDueSheets = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accountsToken');
      const res = await fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      if (res.ok) {
        const backendData = await res.json();
        if (Array.isArray(backendData) && backendData.length > 0) {
          const parsed = backendData.map(item => {
            let invs = [];
            if (item.invoicesJson) {
              try { invs = JSON.parse(item.invoicesJson); } catch (e) { invs = []; }
            } else if (item.invoices && Array.isArray(item.invoices)) {
              invs = item.invoices;
            }
            return {
              id: item.id,
              dueSheetNo: item.dueSheetNo || `DS-${String(item.id).padStart(4, '0')}`,
              receivedPayment: item.receivedPayment || 'Payment',
              invoiceStatus: item.invoiceStatus || item.status || 'Invoice received',
              entryDate: item.entryDate || '',
              referenceType: item.referenceType || (item.chequeNo ? 'Cheque' : 'Cash'),
              referenceNumber: item.referenceNumber || item.chequeNo || '-',
              details: item.details || item.particulars || '',
              transferMode: item.transferMode || 'BANK',
              expenditureAmount: parseFloat(item.expenditureAmount || 0),
              employeeName: item.employeeName || item.details || '',
              employeeCode: item.employeeCode || '',
              designation: item.designation || '',
              department: item.department || '',
              invoices: calculateRunningVoucherBalance(invs.length > 0 ? invs : [
                {
                  id: `inv-${item.id}-1`,
                  companyName: item.details || 'General Vendor',
                  invoiceDate: item.entryDate || 'PENDING',
                  invoiceNo: '101',
                  invoiceAmount: parseFloat(item.adjustedAmount || item.expenditureAmount || 0),
                  balance: 0
                }
              ], parseFloat(item.expenditureAmount || 0)),
              adjustedDate: item.adjustedDate || item.entryDate,
              amountReceivedFrom: parseFloat(item.amountReceivedFrom || item.adjustedAmount || 0),
              referenceScheme: item.referenceScheme || item.adjustedBillDetails || 'CMCHIS',
              remarks: item.remarks || item.adjustedBillDetails || '',
              finalStatus: item.finalStatus || (item.balance <= 0 ? 'Closed' : 'Partially Adjusted')
            };
          });
          setDueSheets(parsed);
          saveToLocalStorage(parsed);
          return;
        }
      }
      
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        setDueSheets(JSON.parse(cached));
      } else {
        setDueSheets(INITIAL_DUE_SHEETS);
        saveToLocalStorage(INITIAL_DUE_SHEETS);
      }
    } catch (err) {
      console.warn('Backend unavailable, using cached/initial Petty Cash Due Sheet entries.', err);
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        setDueSheets(JSON.parse(cached));
      } else {
        setDueSheets(INITIAL_DUE_SHEETS);
      }
    } finally {
      setLoading(false);
    }
  };

  const saveToLocalStorage = (data) => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  };

  const showNotification = (msg, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(''), 4000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // 1st Input Handlers
  const handleStage1Submit = async (e) => {
    e.preventDefault();
    if (!stage1Form.details || !stage1Form.paymentAmount) {
      showNotification('Please fill all required fields (*)', true);
      return;
    }

    const assignedDsNo = nextDueSheetNo;
    const newEntry = {
      id: Date.now(),
      dueSheetNo: assignedDsNo,
      receivedPayment: stage1Form.receivedPayment,
      invoiceStatus: stage1Form.invoiceStatus,
      entryDate: stage1Form.entryDate,
      referenceType: stage1Form.referenceType,
      referenceNumber: stage1Form.referenceNumber || '-',
      details: stage1Form.details,
      transferMode: stage1Form.transferMode,
      expenditureAmount: parseFloat(stage1Form.paymentAmount || 0),
      employeeName: stage1Form.employeeName || stage1Form.details,
      employeeCode: stage1Form.employeeCode || '-',
      designation: stage1Form.designation || 'Staff',
      department: stage1Form.department || 'Hospital Administration',
      invoices: [
        {
          id: `inv-${Date.now()}-1`,
          companyName: '',
          invoiceDate: stage1Form.entryDate,
          invoiceNo: '',
          balanceVoucherAmount: parseFloat(stage1Form.paymentAmount || 0),
          invoiceAmount: parseFloat(stage1Form.paymentAmount || 0),
          balance: parseFloat(stage1Form.paymentAmount || 0)
        }
      ],
      adjustedDate: stage1Form.entryDate,
      amountReceivedFrom: 0,
      referenceScheme: 'CMCHIS',
      remarks: 'Payment advance recorded',
      finalStatus: 'Pending'
    };

    try {
      const token = localStorage.getItem('accountsToken');
      const payload = {
        dueSheetNo: newEntry.dueSheetNo,
        receivedPayment: newEntry.receivedPayment,
        invoiceStatus: newEntry.invoiceStatus,
        entryDate: newEntry.entryDate,
        referenceType: newEntry.referenceType,
        referenceNumber: newEntry.referenceNumber,
        details: newEntry.details,
        transferMode: newEntry.transferMode,
        expenditureAmount: newEntry.expenditureAmount,
        balance: newEntry.expenditureAmount,
        remarks: newEntry.remarks,
        status: 'PENDING',
        invoicesJson: JSON.stringify(newEntry.invoices)
      };

      await fetch(`${API_BASE_URL}/api/accounts/duesheet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn('Backend sync failed, saved locally');
    }

    const updated = [newEntry, ...dueSheets];
    setDueSheets(updated);
    saveToLocalStorage(updated);
    showNotification(`Petty Cash Advance ${newEntry.dueSheetNo} created successfully!`);

    // Reset Form
    setStage1Form({
      receivedPayment: 'Payment',
      invoiceStatus: 'Invoice received',
      entryDate: new Date().toISOString().split('T')[0],
      referenceType: 'Cheque',
      referenceNumber: '',
      details: '',
      transferMode: 'BANK',
      paymentAmount: '',
      employeeName: '',
      employeeCode: '',
      designation: '',
      department: ''
    });

    setSelectedDsForStage2(newEntry.dueSheetNo);
    setStage2Invoices(newEntry.invoices);
  };

  // 2nd Input Selection
  useEffect(() => {
    if (selectedDsForStage2) {
      const target = dueSheets.find(d => d.dueSheetNo === selectedDsForStage2);
      if (target) {
        const advanceAmt = parseFloat(target.expenditureAmount || 0);
        setStage2Invoices(calculateRunningVoucherBalance(target.invoices || [], advanceAmt));
      }
    } else if (dueSheets.length > 0) {
      setSelectedDsForStage2(dueSheets[0].dueSheetNo);
      const advanceAmt = parseFloat(dueSheets[0].expenditureAmount || 0);
      setStage2Invoices(calculateRunningVoucherBalance(dueSheets[0].invoices || [], advanceAmt));
    }
  }, [selectedDsForStage2, dueSheets]);

  // 3rd Input Selection
  useEffect(() => {
    if (selectedDsForStage3) {
      const target = dueSheets.find(d => d.dueSheetNo === selectedDsForStage3);
      if (target) {
        setStage3Form({
          adjustedDate: target.adjustedDate || new Date().toISOString().split('T')[0],
          amountReceivedFrom: target.amountReceivedFrom || target.expenditureAmount || '',
          referenceScheme: target.referenceScheme || 'CMCHIS',
          remarks: target.remarks || 'Received from CMCHIS',
          finalStatus: target.finalStatus || 'Partially Adjusted'
        });
      }
    } else if (dueSheets.length > 0) {
      setSelectedDsForStage3(dueSheets[0].dueSheetNo);
    }
  }, [selectedDsForStage3, dueSheets]);

  // Active Due Sheet Advance Amount for 2nd Input
  const selectedDsAdvance = useMemo(() => {
    const target = dueSheets.find(d => d.dueSheetNo === selectedDsForStage2);
    return parseFloat(target?.expenditureAmount || 0);
  }, [selectedDsForStage2, dueSheets]);

  // Instant calculation of Voucher Balance (வவுச்சர் நிலுவை) for row index
  const getStage2RowBalance = (rowIdx) => {
    let rem = selectedDsAdvance;
    for (let i = 0; i <= rowIdx; i++) {
      const amt = parseFloat(stage2Invoices[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
    }
    return rem;
  };

  // Stage 2 Row Manipulation (Add / Delete Row / Change) with instant calculation
  const handleAddInvoiceRow = () => {
    let rem = selectedDsAdvance;
    for (let i = 0; i < stage2Invoices.length; i++) {
      const amt = parseFloat(stage2Invoices[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
    }

    const newRow = {
      id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      companyName: '',
      invoiceDate: new Date().toISOString().split('T')[0],
      invoiceNo: '',
      invoiceAmount: '',
      balance: rem
    };
    setStage2Invoices([...stage2Invoices, newRow]);
  };

  const handleDeleteInvoiceRow = (index) => {
    if (stage2Invoices.length <= 1) {
      showNotification('At least one invoice row is required.', true);
      return;
    }
    const updated = stage2Invoices.filter((_, i) => i !== index);
    let rem = selectedDsAdvance;
    for (let i = 0; i < updated.length; i++) {
      const amt = parseFloat(updated[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      updated[i].balance = rem;
    }
    setStage2Invoices(updated);
  };

  const handleInvoiceChange = (index, field, value) => {
    const updated = [...stage2Invoices];
    updated[index] = {
      ...updated[index],
      [field]: value
    };

    // Recalculate running வவுச்சர் நிலுவை for every row instantly
    let rem = selectedDsAdvance;
    for (let i = 0; i < updated.length; i++) {
      const amt = parseFloat(updated[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      updated[i].balance = rem;
    }
    setStage2Invoices(updated);
  };

  const handleSaveStage2Invoices = async () => {
    if (!selectedDsForStage2) {
      showNotification('Please select a Due Sheet No.', true);
      return;
    }

    const advanceAmt = selectedDsAdvance;
    let rem = advanceAmt;
    const finalizedInvoices = stage2Invoices.map(inv => {
      const amt = parseFloat(inv.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      return {
        ...inv,
        balance: rem
      };
    });

    const totalInvoiced = finalizedInvoices.reduce((sum, inv) => sum + (parseFloat(inv.invoiceAmount) || 0), 0);
    const netBal = Math.max(0, advanceAmt - totalInvoiced);
    const newStatus = netBal === 0 ? 'Closed' : (totalInvoiced > 0 ? 'Partially Adjusted' : 'Pending');

    const updatedSheets = dueSheets.map(ds => {
      if (ds.dueSheetNo === selectedDsForStage2) {
        const updatedDs = {
          ...ds,
          invoices: finalizedInvoices,
          adjustedAmount: totalInvoiced,
          balance: netBal,
          finalStatus: newStatus
        };

        if (ds.id) {
          fetch(`${API_BASE_URL}/api/accounts/duesheet/${ds.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoicesJson: JSON.stringify(finalizedInvoices),
              adjustedAmount: totalInvoiced,
              balance: netBal,
              finalStatus: newStatus
            })
          }).catch(err => console.warn('Backend PUT error', err));
        }

        return updatedDs;
      }
      return ds;
    });

    setDueSheets(updatedSheets);
    saveToLocalStorage(updatedSheets);
    showNotification(`Invoices for ${selectedDsForStage2} saved successfully! வவுச்சர் நிலுவை: ₹ ${netBal.toLocaleString('en-IN')}`);
  };

  // Stage 3 Settlement Save
  const handleSaveStage3Settlement = async (e) => {
    e.preventDefault();
    if (!selectedDsForStage3) {
      showNotification('Please select a Due Sheet No.', true);
      return;
    }

    const updatedSheets = dueSheets.map(ds => {
      if (ds.dueSheetNo === selectedDsForStage3) {
        const received = parseFloat(stage3Form.amountReceivedFrom) || 0;
        const netBal = Math.max(0, ds.expenditureAmount - received);
        const calcStatus = netBal <= 0 ? 'Closed' : 'Partially Adjusted';

        const updatedDs = {
          ...ds,
          adjustedDate: stage3Form.adjustedDate,
          amountReceivedFrom: received,
          referenceScheme: stage3Form.referenceScheme,
          remarks: stage3Form.remarks,
          finalStatus: stage3Form.finalStatus || calcStatus
        };

        if (ds.id) {
          fetch(`${API_BASE_URL}/api/accounts/duesheet/${ds.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              adjustedDate: stage3Form.adjustedDate,
              amountReceivedFrom: received,
              referenceScheme: stage3Form.referenceScheme,
              remarks: stage3Form.remarks,
              finalStatus: stage3Form.finalStatus || calcStatus,
              adjustedAmount: received,
              balance: netBal
            })
          }).catch(err => console.warn('Backend settlement sync error', err));
        }

        return updatedDs;
      }
      return ds;
    });

    setDueSheets(updatedSheets);
    saveToLocalStorage(updatedSheets);
    showNotification(`Settlement for ${selectedDsForStage3} updated successfully!`);
  };

  // Modal Map actions
  const getModalRowBalance = (rowIdx) => {
    const adv = parseFloat(activeModalDueSheet?.expenditureAmount || 0);
    let rem = adv;
    const invs = activeModalDueSheet?.invoices || [];
    for (let i = 0; i <= rowIdx; i++) {
      const amt = parseFloat(invs[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
    }
    return rem;
  };

  const handleOpenMapModal = (dueSheet) => {
    const adv = parseFloat(dueSheet?.expenditureAmount || 0);
    let rem = adv;
    const computedInvs = (dueSheet.invoices || []).map(inv => {
      const amt = parseFloat(inv.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      return { ...inv, balance: rem };
    });

    setActiveModalDueSheet({
      ...JSON.parse(JSON.stringify(dueSheet)),
      invoices: computedInvs
    });
    setMapModalOpen(true);
  };

  const handleModalAddRow = () => {
    if (!activeModalDueSheet) return;
    const adv = parseFloat(activeModalDueSheet.expenditureAmount || 0);
    let rem = adv;
    for (let i = 0; i < (activeModalDueSheet.invoices || []).length; i++) {
      const amt = parseFloat(activeModalDueSheet.invoices[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
    }
    const newRow = {
      id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      companyName: '',
      invoiceDate: new Date().toISOString().split('T')[0],
      invoiceNo: '',
      invoiceAmount: '',
      balance: rem
    };
    setActiveModalDueSheet({
      ...activeModalDueSheet,
      invoices: [...(activeModalDueSheet.invoices || []), newRow]
    });
  };

  const handleModalDeleteRow = (index) => {
    if (!activeModalDueSheet || activeModalDueSheet.invoices.length <= 1) {
      showNotification('At least one invoice row is required.', true);
      return;
    }
    const filtered = activeModalDueSheet.invoices.filter((_, i) => i !== index);
    const adv = parseFloat(activeModalDueSheet.expenditureAmount || 0);
    let rem = adv;
    const updatedInvs = filtered.map(inv => {
      const amt = parseFloat(inv.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      return { ...inv, balance: rem };
    });

    setActiveModalDueSheet({
      ...activeModalDueSheet,
      invoices: updatedInvs
    });
  };

  const handleModalInvoiceChange = (index, field, value) => {
    if (!activeModalDueSheet) return;
    const updatedInvs = [...activeModalDueSheet.invoices];
    updatedInvs[index] = {
      ...updatedInvs[index],
      [field]: value
    };

    const adv = parseFloat(activeModalDueSheet.expenditureAmount || 0);
    let rem = adv;
    for (let i = 0; i < updatedInvs.length; i++) {
      const amt = parseFloat(updatedInvs[i]?.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      updatedInvs[i].balance = rem;
    }

    setActiveModalDueSheet({
      ...activeModalDueSheet,
      invoices: updatedInvs
    });
  };

  const handleSaveModalInvoices = () => {
    if (!activeModalDueSheet) return;
    const adv = parseFloat(activeModalDueSheet.expenditureAmount || 0);
    let rem = adv;
    const finalizedInvs = activeModalDueSheet.invoices.map(inv => {
      const amt = parseFloat(inv.invoiceAmount) || 0;
      rem = Math.max(0, rem - amt);
      return { ...inv, balance: rem };
    });

    const totalInvoiced = finalizedInvs.reduce((sum, inv) => sum + (parseFloat(inv.invoiceAmount) || 0), 0);
    const netBal = Math.max(0, adv - totalInvoiced);
    const newStatus = netBal === 0 ? 'Closed' : (totalInvoiced > 0 ? 'Partially Adjusted' : 'Pending');

    const updatedModalDs = {
      ...activeModalDueSheet,
      invoices: finalizedInvs,
      adjustedAmount: totalInvoiced,
      balance: netBal,
      finalStatus: newStatus
    };

    const updatedSheets = dueSheets.map(ds => {
      if (ds.dueSheetNo === activeModalDueSheet.dueSheetNo) {
        return updatedModalDs;
      }
      return ds;
    });

    if (activeModalDueSheet.id) {
      fetch(`${API_BASE_URL}/api/accounts/duesheet/${activeModalDueSheet.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoicesJson: JSON.stringify(finalizedInvs),
          adjustedAmount: totalInvoiced,
          balance: netBal,
          finalStatus: newStatus
        })
      }).catch(err => console.warn('Backend PUT error', err));
    }

    setDueSheets(updatedSheets);
    saveToLocalStorage(updatedSheets);
    setMapModalOpen(false);
    showNotification(`Invoices updated for ${activeModalDueSheet.dueSheetNo}! வவுச்சர் நிலுவை: ₹ ${netBal.toLocaleString('en-IN')}`);
  };

  // Cash Advance Form (Voucher) Open
  const handleOpenCashAdvanceForm = (dueSheet) => {
    const ds = dueSheet || (dueSheets.length > 0 ? dueSheets[0] : null);
    if (ds) {
      setVoucherData({
        date: ds.entryDate || new Date().toISOString().split('T')[0],
        name: ds.employeeName || ds.details || 'Sangu balan',
        employeeCode: ds.employeeCode || 'EMP-1042',
        designation: ds.designation || 'Staff',
        department: ds.department || 'Hospital Store',
        requestedAmount: parseFloat(ds.expenditureAmount || 0).toLocaleString('en-IN'),
        purposeOfCashAdvance: ds.details || 'Temporary cash advance for official hospital expenditure',
        monthly: '2',
        monthlyAmount: (parseFloat(ds.expenditureAmount || 0) / 2).toLocaleString('en-IN'),
        startedFrom: ds.entryDate || '01.02.2026',
        upTo: ds.adjustedDate || '01.04.2026',
        others: 'As per GH norms'
      });
    }
    setVoucherModalOpen(true);
  };

  // Filtered Sheets for Register
  const filteredDueSheets = useMemo(() => {
    return dueSheets.filter(ds => {
      if (startDate && ds.entryDate && ds.entryDate < startDate) return false;
      if (endDate && ds.entryDate && ds.entryDate > endDate) return false;

      if (statusFilter !== 'ALL') {
        if (statusFilter === 'CLOSED' && ds.finalStatus !== 'Closed') return false;
        if (statusFilter === 'PARTIAL' && ds.finalStatus !== 'Partially Adjusted') return false;
        if (statusFilter === 'PENDING' && ds.finalStatus !== 'Pending') return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesDs = ds.dueSheetNo?.toLowerCase().includes(q) ||
                          ds.details?.toLowerCase().includes(q) ||
                          ds.referenceNumber?.toLowerCase().includes(q) ||
                          ds.transferMode?.toLowerCase().includes(q) ||
                          ds.employeeName?.toLowerCase().includes(q);
        const matchesInvoices = ds.invoices?.some(inv => 
          inv.companyName?.toLowerCase().includes(q) ||
          inv.invoiceNo?.toLowerCase().includes(q)
        );
        if (!matchesDs && !matchesInvoices) return false;
      }

      return true;
    });
  }, [dueSheets, startDate, endDate, statusFilter, searchQuery]);

  // KPI Calculations
  const totalPaymentExpenditure = useMemo(() => {
    return dueSheets.reduce((sum, ds) => sum + (parseFloat(ds.expenditureAmount) || 0), 0);
  }, [dueSheets]);

    const totalSettledAmount = useMemo(() => {
    return dueSheets.reduce((sum, ds) => sum + (parseFloat(ds.amountReceivedFrom) || 0), 0);
  }, [dueSheets]);
  const totalAdjustedAmount = useMemo(() => {
    return dueSheets.reduce((sum, ds) => {
      const invAdj = ds.invoices?.reduce((isum, inv) => isum + (parseFloat(inv.invoiceAmount || inv.adjustedAmount) || 0), 0) || 0;
      return sum + (ds.amountReceivedFrom ? Math.max(invAdj, parseFloat(ds.amountReceivedFrom)) : invAdj);
    }, 0);
  }, [dueSheets]);

  const netPendingBalance = Math.max(0, totalPaymentExpenditure - totalAdjustedAmount);

  // =========================================================================
  // 1. PENDING (NON-SETTLEMENT) & 2. SETTLEMENT LIST REPORT GENERATORS (PDF & EXCEL)
  // =========================================================================
  const getPendingDueSheets = () => {
    return dueSheets.filter(ds => {
      const exp = parseFloat(ds.expenditureAmount || 0);
      const rec = parseFloat(ds.amountReceivedFrom || 0);
      const netBal = Math.max(0, exp - rec);
      return ds.finalStatus !== 'Closed' || netBal > 0;
    });
  };

  const getSettledDueSheets = () => {
    return dueSheets.filter(ds => {
      const rec = parseFloat(ds.amountReceivedFrom || 0);
      return ds.finalStatus === 'Closed' || rec > 0;
    });
  };

  // 1. Download Pending (Non-Settlement) PDF
  const handleDownloadPendingPDF = () => {
    try {
      const list = getPendingDueSheets();
      const doc = new jsPDF('l', 'mm', 'a4');
      
      doc.setFontSize(15);
      doc.setTextColor(15, 76, 129);
      doc.text("Government Hospital Virudhachalam", 14, 12);
      
      doc.setFontSize(11);
      doc.setTextColor(185, 28, 28);
      doc.text("1. PETTY CASH TEMPORARY ADVANCE - PENDING (NON-SETTLEMENT) REPORT", 14, 18);
      
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`தற்காலிக முன்பணம் - நிலுவைப் பட்டியல் (செட்டில் ஆகாதவை) | Date: ${new Date().toLocaleDateString('en-GB')} | Total Records: ${list.length}`, 14, 23);

      const tableRows = [];
      let totExp = 0;
      let totInvoiced = 0;
      let totSettled = 0;
      let totNetBal = 0;

      list.forEach((ds, idx) => {
        const exp = Math.round(parseFloat(ds.expenditureAmount || 0));
        const invSum = ds.invoices?.reduce((s, inv) => s + Math.round(parseFloat(inv.invoiceAmount || 0)), 0) || 0;
        const rec = Math.round(parseFloat(ds.amountReceivedFrom || 0));
        const netBal = Math.max(0, exp - rec);
        const voucherBal = Math.max(0, exp - invSum);

        totExp += exp;
        totInvoiced += invSum;
        totSettled += rec;
        totNetBal += netBal;

        tableRows.push([
          idx + 1,
          ds.dueSheetNo,
          ds.entryDate || '-',
          ds.employeeName || ds.details || '-',
          ds.transferMode || 'BANK',
          `Rs. ${formatCurrency(exp)}`,
          `Rs. ${formatCurrency(invSum)}`,
          voucherBal === 0 ? 'NIL' : `Rs. ${formatCurrency(voucherBal)}`,
          `Rs. ${formatCurrency(rec)}`,
          `Rs. ${formatCurrency(netBal)}`,
          ds.referenceScheme || '-',
          ds.finalStatus || 'Pending'
        ]);
      });

      autoTable(doc, {
        startY: 26,
        head: [['S.No', 'Due Sheet No', 'Date', 'Employee / Details', 'Mode', 'Advance Given', 'Total Invoiced', 'Voucher Balance', 'Amount Settled', 'Net Pending Balance', 'Scheme', 'Status']],
        body: tableRows,
        foot: [[
          'TOTAL', '', '', `${list.length} Records`, '', 
          `Rs. ${formatCurrency(totExp)}`, 
          `Rs. ${formatCurrency(totInvoiced)}`, 
          '', 
          `Rs. ${formatCurrency(totSettled)}`, 
          `Rs. ${formatCurrency(totNetBal)}`, 
          '', ''
        ]],
        theme: 'grid',
        headStyles: { fillColor: [185, 28, 28], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        footStyles: { fillColor: [248, 250, 252], textColor: [185, 28, 28], fontStyle: 'bold', fontSize: 8.5 },
        styles: { fontSize: 7.5, cellPadding: 2.2 },
        alternateRowStyles: { fillColor: [254, 242, 242] }
      });

      doc.save(`Petty_Cash_Pending_Non_Settlement_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      showNotification('Pending (Non-Settlement) PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF error', err);
      showNotification('Error generating Pending PDF report', true);
    }
  };

  // 1. Download Pending (Non-Settlement) Excel / CSV
  const handleDownloadPendingExcel = () => {
    const list = getPendingDueSheets();
    const headers = [
      'S.No', 'Due Sheet No', 'Date', 'Employee / Particulars', 'Transfer Mode', 'Advance Given (Rs)',
      'Total Invoiced (Rs)', 'Voucher Balance (Rs)', 'Amount Settled (Rs)', 'Net Pending Balance (Rs)', 'Scheme Reference', 'Remarks', 'Status'
    ];

    const rows = list.map((ds, idx) => {
      const exp = Math.round(parseFloat(ds.expenditureAmount || 0));
      const invSum = ds.invoices?.reduce((s, inv) => s + Math.round(parseFloat(inv.invoiceAmount || 0)), 0) || 0;
      const rec = Math.round(parseFloat(ds.amountReceivedFrom || 0));
      const netBal = Math.max(0, exp - rec);
      const voucherBal = Math.max(0, exp - invSum);
      return [
        idx + 1,
        ds.dueSheetNo,
        ds.entryDate || '',
        `"${(ds.employeeName || ds.details || '').replace(/"/g, '""')}"`,
        ds.transferMode || 'BANK',
        exp,
        invSum,
        voucherBal,
        rec,
        netBal,
        ds.referenceScheme || '',
        `"${(ds.remarks || '').replace(/"/g, '""')}"`,
        ds.finalStatus || 'Pending'
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Petty_Cash_Pending_Non_Settlement_Report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Pending (Non-Settlement) Excel downloaded successfully!');
  };

  // 2. Download Settlement List PDF
  const handleDownloadSettlementPDF = () => {
    try {
      const list = getSettledDueSheets();
      const doc = new jsPDF('l', 'mm', 'a4');
      
      doc.setFontSize(15);
      doc.setTextColor(15, 76, 129);
      doc.text("Government Hospital Virudhachalam", 14, 12);
      
      doc.setFontSize(11);
      doc.setTextColor(21, 128, 61);
      doc.text("2. PETTY CASH TEMPORARY ADVANCE - SETTLEMENT LIST REPORT", 14, 18);
      
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`தற்காலிக முன்பணம் - முடிக்கப்பட்ட தீர்வு பட்டியல் (Settled Due Sheets) | Date: ${new Date().toLocaleDateString('en-GB')} | Total Records: ${list.length}`, 14, 23);

      const tableRows = [];
      let totExp = 0;
      let totSettled = 0;

      list.forEach((ds, idx) => {
        const exp = Math.round(parseFloat(ds.expenditureAmount || 0));
        const rec = Math.round(parseFloat(ds.amountReceivedFrom || 0));
        totExp += exp;
        totSettled += rec;

        const vendorSummary = ds.invoices && ds.invoices.length > 0 
          ? ds.invoices.map(i => `${i.companyName || 'Vendor'} (No: ${i.invoiceNo || '-'}, Rs.${formatCurrency(i.invoiceAmount)})`).join('; ')
          : '-';

        tableRows.push([
          idx + 1,
          ds.dueSheetNo,
          ds.entryDate || '-',
          ds.employeeName || ds.details || '-',
          `Rs. ${formatCurrency(exp)}`,
          vendorSummary,
          ds.adjustedDate || '-',
          `Rs. ${formatCurrency(rec)}`,
          ds.referenceScheme || 'CMCHIS',
          ds.remarks || 'Settled',
          ds.finalStatus || 'Closed'
        ]);
      });

      autoTable(doc, {
        startY: 26,
        head: [['S.No', 'Due Sheet No', 'Advance Date', 'Employee / Details', 'Advance Disbursed', 'Vendor Invoices Breakdown', 'Settled Date', 'Amount Settled', 'Scheme Reference', 'Remarks', 'Status']],
        body: tableRows,
        foot: [[
          'TOTAL', '', '', `${list.length} Records`, 
          `Rs. ${formatCurrency(totExp)}`, 
          '', '', 
          `Rs. ${formatCurrency(totSettled)}`, 
          '', '', ''
        ]],
        theme: 'grid',
        headStyles: { fillColor: [21, 128, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
        footStyles: { fillColor: [248, 250, 252], textColor: [21, 128, 61], fontStyle: 'bold', fontSize: 8.5 },
        styles: { fontSize: 7.5, cellPadding: 2.2 },
        alternateRowStyles: { fillColor: [240, 253, 244] }
      });

      doc.save(`Petty_Cash_Settlement_List_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      showNotification('Settlement List PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF error', err);
      showNotification('Error generating Settlement List PDF', true);
    }
  };

  // 2. Download Settlement List Excel / CSV
  const handleDownloadSettlementExcel = () => {
    const list = getSettledDueSheets();
    const headers = [
      'S.No', 'Due Sheet No', 'Advance Date', 'Employee / Particulars', 'Transfer Mode', 'Advance Given (Rs)',
      'Vendor Invoices Breakdown', 'Settled Date', 'Amount Settled / Received (Rs)', 'Scheme Reference', 'Remarks', 'Final Status'
    ];

    const rows = list.map((ds, idx) => {
      const exp = Math.round(parseFloat(ds.expenditureAmount || 0));
      const rec = Math.round(parseFloat(ds.amountReceivedFrom || 0));
      const vendorSummary = ds.invoices && ds.invoices.length > 0 
        ? ds.invoices.map(i => `${i.companyName || 'Vendor'} (No: ${i.invoiceNo || '-'}, Rs.${formatCurrency(i.invoiceAmount)})`).join('; ')
        : '-';

      return [
        idx + 1,
        ds.dueSheetNo,
        ds.entryDate || '',
        `"${(ds.employeeName || ds.details || '').replace(/"/g, '""')}"`,
        ds.transferMode || 'BANK',
        exp,
        `"${vendorSummary.replace(/"/g, '""')}"`,
        ds.adjustedDate || '',
        rec,
        ds.referenceScheme || '',
        `"${(ds.remarks || '').replace(/"/g, '""')}"`,
        ds.finalStatus || 'Closed'
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Petty_Cash_Settlement_List_Report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Settlement List Excel downloaded successfully!');
  };

  // 3. Download Full Master Register PDF
  const handleDownloadMasterPDF = () => {
    try {
      const doc = new jsPDF('l', 'mm', 'a4');
      doc.setFontSize(15);
      doc.setTextColor(15, 76, 129);
      doc.text("Government Hospital Virudhachalam", 14, 12);
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("PETTY CASH TEMPORARY ADVANCE - DUE SHEET MASTER REGISTER", 14, 18);
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`முழு பதிவேடு | Generated: ${new Date().toLocaleDateString('en-GB')} | Total Records: ${filteredDueSheets.length}`, 14, 23);

      const tableRows = [];
      filteredDueSheets.forEach(ds => {
        const invList = ds.invoices && ds.invoices.length > 0 ? ds.invoices : [{ companyName: '-', invoiceDate: '-', invoiceNo: '-', invoiceAmount: 0, balance: 0 }];
        invList.forEach((inv, idx) => {
          tableRows.push([
            idx === 0 ? ds.dueSheetNo : '====>',
            idx === 0 ? ds.entryDate : '====>',
            idx === 0 ? ds.details : '====>',
            idx === 0 ? `Rs. ${formatCurrency(ds.expenditureAmount)}` : '====>',
            inv.companyName || '-',
            inv.invoiceDate || '-',
            inv.invoiceNo && inv.invoiceNo !== '####' ? inv.invoiceNo : '-',
            `Rs. ${formatCurrency(inv.invoiceAmount)}`,
            inv.balance === 0 || inv.balance === '0' ? 'NIL' : `Rs. ${formatCurrency(inv.balance)}`,
            idx === 0 ? (ds.adjustedDate || '-') : '====>',
            idx === 0 ? `Rs. ${formatCurrency(ds.amountReceivedFrom)}` : '====>',
            idx === 0 ? ds.referenceScheme : '====>',
            idx === 0 ? ds.finalStatus : '====>'
          ]);
        });
      });

      autoTable(doc, {
        startY: 26,
        head: [['Due Sheet No', 'Date', 'Details', 'Payment', 'Company Name', 'Inv Date', 'Inv No', 'Inv Amt', 'Balance', 'Adjusted Date', 'Settled Amt', 'Scheme', 'Status']],
        body: tableRows,
        foot: [[
          'TOTAL', '', '', `Rs. ${formatCurrency(totalPaymentExpenditure)}`, 
          '', '', '', `Rs. ${formatCurrency(totalAdjustedAmount)}`, '', '', 
          `Rs. ${formatCurrency(totalSettledAmount)}`, '', ''
        ]],
        theme: 'grid',
        headStyles: { fillColor: [15, 76, 129], textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
        footStyles: { fillColor: [248, 250, 252], textColor: [15, 76, 129], fontStyle: 'bold', fontSize: 8 },
        styles: { fontSize: 7, cellPadding: 2 }
      });

      doc.save(`Petty_Cash_Master_Register_${new Date().toISOString().split('T')[0]}.pdf`);
      showNotification('Master Register PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF error', err);
      showNotification('Error generating Master Register PDF', true);
    }
  };

  // Print & Export Handlers
  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = [
      'Due Sheet No', 'Received/Payment', 'Invoice Status', 'Date', 'Reference Type', 'Reference Number', 'Details/Reasons', 'Transfer Mode', 'Payment (Rs)',
      'Company Name', 'Invoice Date', 'Invoice No', 'Balance Voucher Amount (Rs)', 'Invoice Amount (Rs)', 'Adjusted Amount (Rs)', 'Balance (Rs)',
      'Adjusted Date', 'Amount Received From (Rs)', 'Scheme Reference'
    ];

    const rows = [];
    filteredDueSheets.forEach(ds => {
      const invList = ds.invoices && ds.invoices.length > 0 ? ds.invoices : [{ companyName: '-', invoiceDate: '-', invoiceNo: '-', invoiceAmount: 0, balance: 0 }];
      invList.forEach((inv, idx) => {
        rows.push([
          idx === 0 ? ds.dueSheetNo : '====>',
          idx === 0 ? ds.receivedPayment : '====>',
          idx === 0 ? ds.invoiceStatus : '====>',
          idx === 0 ? ds.entryDate : '====>',
          idx === 0 ? ds.referenceType : '====>',
          idx === 0 ? ds.referenceNumber : '====>',
          idx === 0 ? `"${ds.details}"` : '====>',
          idx === 0 ? ds.transferMode : '====>',
          idx === 0 ? ds.expenditureAmount : '====>',
          `"${inv.companyName || '-'}"`,
          inv.invoiceDate || '-',
          inv.invoiceNo || '-',
          inv.balanceVoucherAmount || 0,
          inv.invoiceAmount || 0,
          inv.adjustedAmount || 0,
          inv.balance || 0,
          idx === 0 ? (ds.adjustedDate || '-') : '====>',
          idx === 0 ? (ds.amountReceivedFrom || 0) : '====>',
          idx === 0 ? (ds.referenceScheme || '-') : '====>'
        ]);
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Petty_Cash_Temporary_Advance_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="manager-duesheet-container">
      
      {/* Top Header Bar with Dashboard Name: Petty Cash Temporary Advance */}
      <header className="manager-header-bar">
        <div className="manager-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button 
              onClick={() => navigate('/departments')} 
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontWeight: 'bold' }}
              title="Return to Departments"
            >
              <ArrowLeft size={14} /> Departments
            </button>
            <h2>
              <Receipt size={28} /> Petty Cash Temporary Advance
            </h2>
          </div>
          <p>
            Petty Cash (Due sheet) — Expenditure / Adjustment Receipt Master Register & Cash Advance Forms
          </p>
        </div>

        <nav className="manager-mode-nav">
          <button 
            className={`manager-mode-btn ${activeView === 'register' ? 'active' : ''}`}
            onClick={() => setActiveView('register')}
          >
            <FileSpreadsheet size={17} /> Register View (பதிவேடு)
          </button>
          <button 
            className={`manager-mode-btn ${activeView === 'inputs' ? 'active' : ''}`}
            onClick={() => setActiveView('inputs')}
          >
            <Layers size={17} /> 3 Input Screens (உள்ளீட்டுப் படிவம்)
          </button>
          <button 
            className={`manager-mode-btn ${activeView === 'planMap' ? 'active' : ''}`}
            onClick={() => setActiveView('planMap')}
          >
            <MapPin size={17} /> Plan Map (வரைபடம்)
          </button>
          <button 
            className="manager-mode-btn"
            style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
            onClick={() => handleOpenCashAdvanceForm(null)}
          >
            <FileText size={17} /> Cash Advance Form (படிவம்)
          </button>
        </nav>
      </header>

      {/* Toast Notification */}
      {successMsg && (
        <div style={{ backgroundColor: '#dcfce7', color: '#166534', padding: '12px 18px', borderRadius: '6px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid #86efac' }}>
          <CheckCircle size={20} /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '12px 18px', borderRadius: '6px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid #fca5a5' }}>
          <AlertCircle size={20} /> {errorMsg}
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="manager-kpi-grid">
        <div className="kpi-card blue">
          <span className="kpi-label">Total Due Sheets / Advance</span>
          <span className="kpi-value">{dueSheets.length} Records</span>
          <span className="kpi-subtext">Primary Keys (DS-0001 ...)</span>
        </div>
        <div className="kpi-card orange">
          <span className="kpi-label">Total Payment Given (1st Day)</span>
          <span className="kpi-value">₹ {totalPaymentExpenditure.toLocaleString('en-IN')}</span>
          <span className="kpi-subtext">Petty cash advance disbursed</span>
        </div>
        <div className="kpi-card green">
          <span className="kpi-label">Total Settled / Adjusted</span>
          <span className="kpi-value">₹ {totalAdjustedAmount.toLocaleString('en-IN')}</span>
          <span className="kpi-subtext">Vouchers, Invoices & Schemes</span>
        </div>
        <div className="kpi-card purple">
          <span className="kpi-label">Net Balance Outstanding</span>
          <span className="kpi-value">₹ {netPendingBalance.toLocaleString('en-IN')}</span>
          <span className="kpi-subtext">Pending bill / receipt settlement</span>
        </div>
      </section>

      {/* =========================================================================
          VIEW 1: REGISTER VIEW (Screenshot 1: DUE SHEET ENTRY REGISTER)
          ========================================================================= */}
      {activeView === 'register' && (
        <main className="register-card">
          <div className="register-title-banner">
            <h2>DUE SHEET ENTRY REGISTER (EXPENDITURE / ADJUSTMENT RECEIPT)</h2>
          </div>

          <div className="register-controls-bar">
            <div className="controls-filter-group">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Search size={16} color="#64748b" />
                <input 
                  type="text" 
                  placeholder="Search Due Sheet No, Details, Company..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '240px' }}
                />
              </div>

              <span>From:</span>
              <input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)} 
              />
              <span>To:</span>
              <input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)} 
              />

              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Only</option>
                <option value="PARTIAL">Partially Adjusted</option>
                <option value="CLOSED">Closed (Settled)</option>
              </select>
            </div>

            <div className="controls-actions-group">
              <button className="action-outline-btn" onClick={() => handleOpenCashAdvanceForm(null)}>
                <Receipt size={15} /> Cash Advance Voucher
              </button>

              {/* 1. Pending Non-Settlement Download Group */}
              <div className="btn-group-report">
                <span className="btn-group-label" style={{ color: "#b91c1c", fontWeight: "bold" }}>1. Pending:</span>
                <button className="action-mini-btn btn-pdf-red" onClick={handleDownloadPendingPDF} title="Download 1. Pending (Non-Settlement) PDF">
                  <FileText size={13} /> PDF
                </button>
                <button className="action-mini-btn btn-excel-green" onClick={handleDownloadPendingExcel} title="Download 1. Pending (Non-Settlement) Excel">
                  <Download size={13} /> Excel
                </button>
              </div>

              {/* 2. Settlement List Download Group */}
              <div className="btn-group-report">
                <span className="btn-group-label" style={{ color: "#15803d", fontWeight: "bold" }}>2. Settled:</span>
                <button className="action-mini-btn btn-pdf-green" onClick={handleDownloadSettlementPDF} title="Download 2. Settlement List PDF">
                  <FileText size={13} /> PDF
                </button>
                <button className="action-mini-btn btn-excel-green" onClick={handleDownloadSettlementExcel} title="Download 2. Settlement List Excel">
                  <Download size={13} /> Excel
                </button>
              </div>

              <button className="action-outline-btn" style={{ backgroundColor: "#0f4c81", color: "#ffffff", borderColor: "#0f4c81" }} onClick={() => setReportModalOpen(true)} title="Open Full Reports Download Center">
                <Download size={15} /> All Reports
              </button>

              <button className="action-outline-btn" onClick={handlePrint}>
                <Printer size={15} /> Print Register
              </button>
              <button className="action-outline-btn" onClick={() => setActiveView("inputs")}>
                <Plus size={15} /> New Entry
              </button>
            </div>
          </div>

          <div className="register-table-wrapper">
            <table className="due-sheet-register-table">
              <thead>
                {/* Super Header Row */}
                <tr className="super-header-row">
                  <th colSpan="10" className="super-header-1st" style={{ color: '#0f4c81', fontSize: '1.05rem', letterSpacing: '0.5px' }}>Payment</th>
                  <th colSpan="5" className="super-header-2nd" style={{ color: '#0369a1', fontSize: '1.05rem', letterSpacing: '0.5px' }}>Invoice Received</th>
                  <th colSpan="3" className="super-header-settlement" style={{ color: '#b45309', fontSize: '1.05rem', letterSpacing: '0.5px' }}>Settlement day</th>
                </tr>
                {/* Column Headers Row */}
                <tr className="col-header-row">
                  {/* 1st day columns (10) */}
                  <th>Due sheet No.</th>
                  <th>Map Button</th>
                  <th>Received / Payment</th>
                  <th>Invoice Status</th>
                  <th>Date *</th>
                  <th>Reference Type</th>
                  <th>Reference Number</th>
                  <th>Details *</th>
                  <th>Transfer Mode</th>
                  <th>Payment (₹)</th>

                  {/* 2nd days columns (5) */}
                  <th>company name</th>
                  <th>Invoice date</th>
                  <th>Invoice no.</th>
                  <th>invoice amount (₹)</th>
                  <th>
                    <div>வவுச்சர் நிலுவை</div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 'normal', color: '#64748b' }}>Voucher Balance (₹)</div>
                  </th>

                  {/* Settlement day columns (3) */}
                  <th>Adjusted date</th>
                  <th>amount received From</th>
                  <th>Reference IFHRMS/CMCHIS/NQAS</th>
                </tr>
              </thead>
              <tbody>
                {filteredDueSheets.length === 0 ? (
                  <tr>
                    <td colSpan="18" style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                      No Petty Cash Due Sheet records match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredDueSheets.map((ds) => {
                    const invList = ds.invoices && ds.invoices.length > 0 ? ds.invoices : [
                      { companyName: '-', invoiceDate: '-', invoiceNo: '-', invoiceAmount: 0, balance: 0 }
                    ];

                    return invList.map((inv, idx) => (
                      <tr key={`${ds.dueSheetNo}-${idx}`} className={idx === 0 ? 'row-merged' : 'row-subsequent'}>
                        
                        {/* 1st Day Data */}
                        <td className="text-center" style={{ fontWeight: idx === 0 ? '700' : 'normal', color: idx === 0 ? '#0f4c81' : '#94a3b8' }}>
                          {idx === 0 ? ds.dueSheetNo : '====>'}
                        </td>
                        <td className="text-center">
                          {idx === 0 ? (
                            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                              <button 
                                className="map-pill-btn" 
                                onClick={() => handleOpenMapModal(ds)}
                                title="Click open invoice map"
                              >
                                <MapPin size={12} /> Map
                              </button>
                              <button 
                                style={{ background: '#f59e0b', color: 'white', border: 'none', padding: '3px 6px', borderRadius: '4px', fontSize: '0.72rem', cursor: 'pointer' }}
                                onClick={() => handleOpenCashAdvanceForm(ds)}
                                title="Print Cash Advance Voucher"
                              >
                                Form
                              </button>
                              <button 
                                style={{ background: '#0f766e', color: 'white', border: 'none', padding: '3px 6px', borderRadius: '4px', fontSize: '0.72rem', cursor: 'pointer' }}
                                onClick={() => {
                                  setSelectedDsForStage3(ds.dueSheetNo);
                                  setActiveView('inputs');
                                }}
                                title="Go to Settlement (Stage 3)"
                              >
                                Settle
                              </button>
                            </div>
                          ) : (
                            <div className="table-action-group">
                              <button 
                                className="btn-add-row-mini"
                                onClick={() => handleOpenMapModal(ds)}
                                title="Add/Edit Invoices"
                              >
                                ADD Row
                              </button>
                              <button 
                                className="btn-del-row-mini"
                                onClick={() => handleOpenMapModal(ds)}
                                title="Manage Rows"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="text-center">{idx === 0 ? ds.receivedPayment : '====>'}</td>
                        <td className="text-center">
                          {idx === 0 ? (
                            <span className={`status-badge ${(ds.invoiceStatus || '').toLowerCase().replace(/\s+/g, '-')}`}>
                              {ds.invoiceStatus}
                            </span>
                          ) : '====>'}
                        </td>
                        <td className="text-center">{idx === 0 ? ds.entryDate : '====>'}</td>
                        <td className="text-center">{idx === 0 ? ds.referenceType : '====>'}</td>
                        <td className="text-center">{idx === 0 ? ds.referenceNumber : '====>'}</td>
                        <td className="text-left" style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {idx === 0 ? ds.details : '====>'}
                        </td>
                        <td className="text-center">{idx === 0 ? ds.transferMode : '====>'}</td>
                        <td className="text-right currency-exp">
                          {idx === 0 ? formatCurrency(ds.expenditureAmount) : '====>'}
                        </td>

                        {/* 2nd Days Data (Multi-Row) */}
                        <td className="text-left" style={{ fontWeight: '500' }}>
                          {inv.companyName || 'PENDING'}
                        </td>
                        <td className="text-center">{inv.invoiceDate || 'PENDING'}</td>
                        <td className="text-center">{inv.invoiceNo && inv.invoiceNo !== '####' ? inv.invoiceNo : '-'}</td>
                        <td className="text-right" style={{ fontWeight: '600' }}>
                          {formatCurrency(inv.invoiceAmount)}
                        </td>
                        <td className="text-right currency-bal" style={{ backgroundColor: '#f0fdf4', color: '#166534', fontWeight: 'bold' }}>
                          {inv.balance === 0 || inv.balance === '0' || inv.balance === '0.00' ? 'NIL' : formatCurrency(inv.balance)}
                        </td>

                        {/* Settlement Day Data */}
                        <td className="text-center">
                          {idx === 0 ? (ds.adjustedDate || 'PENDING') : '====>'}
                        </td>
                        <td 
                          className="text-right currency-adj" 
                          style={{ cursor: idx === 0 ? 'pointer' : 'default', fontWeight: 'bold' }}
                          onClick={() => {
                            if (idx === 0) {
                              setSelectedDsForStage3(ds.dueSheetNo);
                              setActiveView('inputs');
                            }
                          }}
                          title={idx === 0 ? "Click to Edit / Update Settlement in Stage 3" : ""}
                        >
                          {idx === 0 ? (ds.amountReceivedFrom ? formatCurrency(ds.amountReceivedFrom) : '0') : '====>'}
                        </td>
                        <td className="text-center" style={{ fontWeight: '600' }}>
                          {idx === 0 ? ds.referenceScheme : '====>'}
                        </td>
                      </tr>
                    ));
                  })
                )}
              </tbody>
              {filteredDueSheets.length > 0 && (
                <tfoot style={{ backgroundColor: '#f8fafc', borderTop: '2px solid #64748b', fontWeight: 'bold' }}>
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'right', padding: '12px' }}>GRAND TOTAL:</td>
                    <td className="text-right currency-exp" style={{ padding: '12px' }}>
                      ₹ {formatCurrency(totalPaymentExpenditure)}
                    </td>
                    <td colSpan="3" style={{ textAlign: 'right', padding: '12px' }}>TOTAL INVOICED:</td>
                    <td className="text-right currency-adj" style={{ padding: '12px' }}>
                      ₹ {formatCurrency(totalAdjustedAmount)}
                    </td>
                    <td style={{ textAlign: 'right', padding: '12px' }}>TOTAL RECEIVED:</td>
                    <td className="text-right" style={{ padding: '12px', color: '#15803d', fontWeight: 'bold' }}>
                      ₹ {formatCurrency(totalSettledAmount)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </main>
      )}

      {/* =========================================================================
          VIEW 2: INPUT SCREENS (Screenshot 2: MASTER FILE 3-INPUT SCREENS)
          ========================================================================= */}
      {activeView === 'inputs' && (
        <main className="inputs-container">
          
          {/* 1. 1st Input - Payment / Due Sheet Entry */}
          <section className="input-stage-card">
            <div className="stage-header-banner stage-1">
              <div>
                <span className="stage-badge-number">1</span>
                1st Input - Payment / Due Sheet Entry
              </div>
              <div className="stage-sub-indicator">
                Primary Key : Due Sheet Number | Due Sheet Amount
              </div>
            </div>

            <div className="input-card-body">
              <form onSubmit={handleStage1Submit}>
                <div className="form-row-grid">
                  
                  {/* Due Sheet No. (Primary Key) - Auto Generated and Non-Editable (No Edit) */}
                  <div className="form-field">
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: '700', color: '#1e293b' }}>Due Sheet No. (Primary Key)</span>
                      <span style={{ 
                        backgroundColor: '#eff6ff', 
                        color: '#0284c7', 
                        fontSize: '0.72rem', 
                        fontWeight: '700',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        border: '1px solid #bae6fd',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <Lock size={12} /> AUTO NUMBER (NO EDIT)
                      </span>
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input 
                        type="text" 
                        value={nextDueSheetNo}
                        readOnly={true}
                        disabled={true}
                        tabIndex={-1}
                        style={{ 
                          backgroundColor: '#f8fafc', 
                          color: '#0369a1', 
                          fontWeight: '800', 
                          fontSize: '1.05rem',
                          cursor: 'not-allowed',
                          border: '2px solid #94a3b8',
                          width: '100%',
                          paddingRight: '36px',
                          userSelect: 'none',
                          letterSpacing: '0.5px'
                        }}
                        title="Auto-generated Primary Key - System Protected (No Edit)"
                      />
                      <Lock size={16} color="#64748b" style={{ position: 'absolute', right: '12px', pointerEvents: 'none' }} />
                    </div>
                    <span style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      🔒 தானாக உருவாகும் முதன்மை எண் (Auto generated - Cannot be edited manually)
                    </span>
                  </div>

                  <div className="form-field">
                    <label>Received / Payment *</label>
                    <select 
                      value={stage1Form.receivedPayment} 
                      onChange={(e) => setStage1Form({ ...stage1Form, receivedPayment: e.target.value })}
                    >
                      <option value="Payment">Payment</option>
                      <option value="Received">Received</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Invoice Status *</label>
                    <select 
                      value={stage1Form.invoiceStatus} 
                      onChange={(e) => setStage1Form({ ...stage1Form, invoiceStatus: e.target.value })}
                    >
                      <option value="Invoice received">Invoice received</option>
                      <option value="Pending">Pending</option>
                      <option value="changed invoice">changed invoice</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Date *</label>
                    <input 
                      type="date" 
                      value={stage1Form.entryDate}
                      onChange={(e) => setStage1Form({ ...stage1Form, entryDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Reference Type</label>
                    <select 
                      value={stage1Form.referenceType} 
                      onChange={(e) => setStage1Form({ ...stage1Form, referenceType: e.target.value })}
                    >
                      <option value="Cheque">Cheque</option>
                      <option value="Cash">Cash</option>
                      <option value="Transfer">Transfer</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Reference Number</label>
                    <input 
                      type="text" 
                      placeholder="e.g. 456123 or TRF789"
                      value={stage1Form.referenceNumber}
                      onChange={(e) => setStage1Form({ ...stage1Form, referenceNumber: e.target.value })}
                    />
                  </div>

                  <div className="form-field" style={{ gridColumn: 'span 2' }}>
                    <label>Details / Reasons *</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Printing machine / Computer purchase / Stationery advance"
                      value={stage1Form.details}
                      onChange={(e) => setStage1Form({ ...stage1Form, details: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Transfer Mode</label>
                    <select 
                      value={stage1Form.transferMode} 
                      onChange={(e) => setStage1Form({ ...stage1Form, transferMode: e.target.value })}
                    >
                      <option value="BANK">BANK</option>
                      <option value="CASH">CASH</option>
                      <option value="ONLINE">ONLINE</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Payment (₹) *</label>
                    <input 
                      type="number" 
                      step="1"
                      min="0"
                      placeholder="0.00"
                      value={stage1Form.paymentAmount}
                      onChange={(e) => setStage1Form({ ...stage1Form, paymentAmount: e.target.value })}
                      required
                      style={{ fontWeight: 'bold', color: '#dc2626' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                  <button type="submit" className="btn-save-stage">
                    <Save size={16} /> Save 1st Input Entry ({nextDueSheetNo})
                  </button>
                </div>
              </form>

              <div style={{ marginTop: '20px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: '#475569' }}>Registered 1st Input Records:</h4>
                <div className="stage-table-wrapper">
                  <table className="stage-input-table">
                    <thead>
                      <tr>
                        <th>Due Sheet No.</th>
                        <th>Map Button</th>
                        <th>Received / Payment</th>
                        <th>Invoice Status</th>
                        <th>Date</th>
                        <th>Reference Type</th>
                        <th>Reference Number</th>
                        <th>Details / Reasons</th>
                        <th>Transfer Mode</th>
                        <th>Payment (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dueSheets.map(ds => (
                        <tr key={ds.dueSheetNo}>
                          <td className="text-center" style={{ fontWeight: 'bold' }}>{ds.dueSheetNo}</td>
                          <td className="text-center">
                            <button 
                              className="map-pill-btn" 
                              onClick={() => {
                                setSelectedDsForStage2(ds.dueSheetNo);
                                showNotification(`Switched to 2nd Input for ${ds.dueSheetNo}`);
                              }}
                            >
                              <MapPin size={12} /> Map
                            </button>
                          </td>
                          <td className="text-center">{ds.receivedPayment}</td>
                          <td className="text-center">
                            <span className={`status-badge ${(ds.invoiceStatus || '').toLowerCase().replace(/\s+/g, '-')}`}>
                              {ds.invoiceStatus}
                            </span>
                          </td>
                          <td className="text-center">{ds.entryDate}</td>
                          <td className="text-center">{ds.referenceType}</td>
                          <td className="text-center">{ds.referenceNumber}</td>
                          <td>{ds.details}</td>
                          <td className="text-center">{ds.transferMode}</td>
                          <td className="text-right currency-exp">
                            {(parseFloat(ds.expenditureAmount) || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </section>

          {/* Red Down Arrow Indicator */}
          <div className="stage-down-arrow">
            <ArrowDown size={30} />
          </div>

          {/* 2. 2nd Input - Invoice / Voucher Details */}
          <section className="input-stage-card">
            <div className="stage-header-banner stage-2">
              <div>
                <span className="stage-badge-number">2</span>
                2nd Input - Invoice / Voucher Details
              </div>
              <div className="stage-sub-indicator">
                Due Sheet No. will be selected from 1st Input (Add Row / Delete Row)
              </div>
            </div>

            <div className="input-card-body">
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', flexWrap: 'wrap' }}>
                <label style={{ fontWeight: '700', fontSize: '0.9rem', color: '#0369a1' }}>
                  Selected Due Sheet Number:
                </label>
                <select 
                  value={selectedDsForStage2} 
                  onChange={(e) => setSelectedDsForStage2(e.target.value)}
                  style={{ padding: '8px 14px', fontSize: '0.9rem', fontWeight: 'bold', border: '2px solid #0284c7', borderRadius: '6px' }}
                >
                  {dueSheets.map(ds => (
                    <option key={ds.dueSheetNo} value={ds.dueSheetNo}>
                      {ds.dueSheetNo} — {ds.details} (₹ {parseFloat(ds.expenditureAmount || 0).toLocaleString()})
                    </option>
                  ))}
                </select>

                <button className="btn-add-row" onClick={handleAddInvoiceRow}>
                  <Plus size={15} /> Add Row
                </button>

                {/* Live Real-time Status Badge */}
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '12px', alignItems: 'center', backgroundColor: '#f8fafc', padding: '6px 14px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                    வழங்கப்பட்ட முன்பணம்: <strong style={{ color: '#0369a1' }}>₹ {selectedDsAdvance.toLocaleString('en-IN')}</strong>
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#475569' }}>|</span>
                  <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                    மொத்த பில்: <strong style={{ color: '#dc2626' }}>₹ {stage2Invoices.reduce((s, inv) => s + (parseFloat(inv.invoiceAmount) || 0), 0).toLocaleString('en-IN')}</strong>
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#475569' }}>|</span>
                  <span style={{ 
                    backgroundColor: '#dcfce7', 
                    color: '#166534', 
                    padding: '3px 10px', 
                    borderRadius: '4px', 
                    fontWeight: 'bold', 
                    fontSize: '0.9rem',
                    border: '1px solid #86efac' 
                  }}>
                    வவுச்சர் நிலுவை: ₹ {Math.max(0, selectedDsAdvance - stage2Invoices.reduce((s, inv) => s + (parseFloat(inv.invoiceAmount) || 0), 0)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="stage-table-wrapper">
                <table className="stage-input-table">
                  <thead>
                    <tr>
                      <th style={{ width: '120px' }}>Due Sheet No.</th>
                      <th>Company Name</th>
                      <th style={{ width: '130px' }}>Invoice Date</th>
                      <th style={{ width: '100px' }}>Invoice No.</th>
                      <th style={{ width: '150px' }}>Invoice Amount (₹)</th>
                      <th style={{ width: '170px' }}>
                        <div>வவுச்சர் நிலுவை</div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 'normal', opacity: 0.9 }}>Voucher Balance (₹)</div>
                      </th>
                      <th style={{ width: '160px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stage2Invoices.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>
                          No invoice rows. Click <strong>Add Row</strong> to add company invoices.
                        </td>
                      </tr>
                    ) : (
                      stage2Invoices.map((inv, idx) => (
                        <tr key={inv.id || idx}>
                          <td className="text-center" style={{ fontWeight: 'bold', color: '#0369a1' }}>
                            {selectedDsForStage2}
                          </td>
                          <td>
                            <input 
                              type="text" 
                              placeholder="e.g. Venkateshwara Murudhachalam"
                              value={inv.companyName}
                              onChange={(e) => handleInvoiceChange(idx, 'companyName', e.target.value)}
                            />
                          </td>
                          <td>
                            <input 
                              type="date" 
                              value={inv.invoiceDate}
                              onChange={(e) => handleInvoiceChange(idx, 'invoiceDate', e.target.value)}
                            />
                          </td>
                          <td>
                            <input 
                              type="text" 
                              placeholder="e.g. 142"
                              value={inv.invoiceNo}
                              onChange={(e) => handleInvoiceChange(idx, 'invoiceNo', e.target.value)}
                            />
                          </td>
                          <td>
                            <input 
                              type="number" 
                              step="1"
                              placeholder="0.00"
                              value={inv.invoiceAmount}
                              onChange={(e) => handleInvoiceChange(idx, 'invoiceAmount', e.target.value)}
                              style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '0.95rem' }}
                            />
                          </td>
                          <td className="text-right currency-bal" style={{ backgroundColor: '#f0fdf4', color: '#166534', fontWeight: 'bold', fontSize: '1.05rem', letterSpacing: '0.3px' }}>
                            ₹ {getStage2RowBalance(idx).toLocaleString('en-IN')}
                          </td>
                          <td className="text-center">
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                              <button className="btn-add-row" onClick={handleAddInvoiceRow} title="Add another invoice row">
                                <Plus size={13} /> Add Row
                              </button>
                              <button className="btn-delete-row" onClick={() => handleDeleteInvoiceRow(idx)} title="Delete this invoice row">
                                <Trash2 size={13} /> Delete Row
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn-save-stage" onClick={handleSaveStage2Invoices}>
                  <Save size={16} /> Save 2nd Input Invoices
                </button>
              </div>
            </div>
          </section>

          {/* Red Down Arrow Indicator */}
          <div className="stage-down-arrow">
            <ArrowDown size={30} />
          </div>

          {/* 3. Settlement Input - Final Adjustment / Receipt */}
          <section className="input-stage-card">
            <div className="stage-header-banner stage-3">
              <div>
                <span className="stage-badge-number">3</span>
                Settlement Input - Final Adjustment / Receipt
              </div>
              <div className="stage-sub-indicator">
                Due Sheet No. will be selected (Auto Fetch Details)
              </div>
            </div>

            <div className="input-card-body">
              <form onSubmit={handleSaveStage3Settlement}>
                <div className="form-row-grid">
                  <div className="form-field">
                    <label>Select Due Sheet No. (Auto Fetch)</label>
                    <select 
                      value={selectedDsForStage3} 
                      onChange={(e) => setSelectedDsForStage3(e.target.value)}
                      style={{ fontWeight: 'bold' }}
                    >
                      {dueSheets.map(ds => (
                        <option key={ds.dueSheetNo} value={ds.dueSheetNo}>
                          {ds.dueSheetNo} — {ds.details} (₹ {parseFloat(ds.expenditureAmount || 0).toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Adjusted Date *</label>
                    <input 
                      type="date" 
                      value={stage3Form.adjustedDate}
                      onChange={(e) => setStage3Form({ ...stage3Form, adjustedDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Amount Received From (₹) *</label>
                    <input 
                      type="number" 
                      step="1"
                      min="0"
                      placeholder="0.00"
                      value={stage3Form.amountReceivedFrom}
                      onChange={(e) => setStage3Form({ ...stage3Form, amountReceivedFrom: e.target.value })}
                      required
                      style={{ fontWeight: 'bold', color: '#16a34a' }}
                    />
                  </div>

                  <div className="form-field">
                    <label>IFHRMS / CMCHIS / NQAS Reference</label>
                    <select 
                      value={stage3Form.referenceScheme}
                      onChange={(e) => setStage3Form({ ...stage3Form, referenceScheme: e.target.value })}
                    >
                      <option value="CMCHIS">CMCHIS</option>
                      <option value="IFHRMS">IFHRMS</option>
                      <option value="NQAS">NQAS</option>
                      <option value="Others">Others</option>
                    </select>
                  </div>

                  <div className="form-field" style={{ gridColumn: 'span 2' }}>
                    <label>Remarks</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Received from CMCHIS"
                      value={stage3Form.remarks}
                      onChange={(e) => setStage3Form({ ...stage3Form, remarks: e.target.value })}
                    />
                  </div>

                  <div className="form-field">
                    <label>Final Status</label>
                    <select 
                      value={stage3Form.finalStatus}
                      onChange={(e) => setStage3Form({ ...stage3Form, finalStatus: e.target.value })}
                      style={{ fontWeight: 'bold' }}
                    >
                      <option value="Partially Adjusted">Partially Adjusted</option>
                      <option value="Closed">Closed</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                  <button type="submit" className="btn-save-stage">
                    <CheckSquare size={16} /> Save Settlement & Finalize
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Master File Info Box matching Screenshot 2 right-side note */}
          <div className="master-file-info-box">
            <h4>Master File Architecture Rules:</h4>
            <ul>
              <li>• Master file is common for all inputs</li>
              <li>• Due Sheet Number is Primary Key (Auto Number — No Edit / System Protected)</li>
              <li>• 1st Input — Payment entry</li>
              <li>• 2nd Input — Invoice / Voucher entry</li>
              <li>• 3rd Input — Settlement entry</li>
              <li>• Add Row / Delete Row for multiple invoices</li>
              <li>• Auto calculation of Balance & Status</li>
            </ul>
          </div>

          <div className="master-file-footer-banner">
            Single Master File &nbsp;|&nbsp; 3 Separate Input Screens &nbsp;|&nbsp; Linked by Due Sheet Number
          </div>

        </main>
      )}

      {/* =========================================================================
          VIEW 3: PLAN MAP (Interactive Architecture)
          ========================================================================= */}
      {activeView === 'planMap' && (
        <main className="plan-map-view-card">
          <div className="plan-map-header">
            <h2>Petty Cash Temporary Advance — System Plan Map</h2>
            <p style={{ color: '#64748b', margin: '4px 0 0 0' }}>
              அரசு மருத்துவமனை கணக்கு பராமரிப்பு - Petty Cash (Due Sheet) முழு திட்ட வரைபடம்
            </p>
          </div>

          <div className="plan-map-grid">
            <div className="plan-map-box" style={{ borderTop: '4px solid #15803d' }}>
              <h3><CreditCard size={18} color="#15803d" /> 1. 1st Day: Payment Entry (Master File)</h3>
              <ul>
                <li><strong>Due Sheet No. (Primary Key)</strong>: தனித்துவமான எண் (Auto Number - No Edit / கைமுறையாக மாற்ற இயலாது)</li>
                <li><strong>Map Button</strong>: 2nd Input-ஐ நேரடியாக இணைக்கும் சாவி</li>
                <li><strong>Received / Payment</strong>: முன்கூட்டியே வழங்கப்படும் செலவு</li>
                <li><strong>Invoice Status</strong>: Pending / Invoice received / Changed invoice</li>
                <li><strong>Payment Amount (₹)</strong>: வழங்கப்பட்ட மொத்த முன்பணம்</li>
              </ul>
            </div>

            <div className="plan-map-box" style={{ borderTop: '4px solid #0369a1' }}>
              <h3><Building size={18} color="#0369a1" /> 2. 2nd Days: Invoices (1:N Multi-Row)</h3>
              <ul>
                <li><strong>Add Row / Delete Row</strong>: ஒரே Due Sheet No.-க்கு கீழ் பல நிறுவன பில்களைச் சேர்த்தல்</li>
                <li><strong>Company Name</strong>: பொருட்களை வழங்கிய நிறுவனத்தின் பெயர்</li>
                <li><strong>Invoice No. & Date</strong>: பில் எண் மற்றும் தேதி</li>
                <li><strong>வவுச்சர் நிலுவை (Voucher Balance)</strong>: <code>வவுச்சர் நிலுவை = முன்பணம் - பில்களின் கூடுதல் தொகை</code></li>
              </ul>
            </div>

            <div className="plan-map-box" style={{ borderTop: '4px solid #b45309' }}>
              <h3><CheckCircle size={18} color="#b45309" /> 3. Settlement Day: Final Adjustment</h3>
              <ul>
                <li><strong>Auto Fetch</strong>: Due Sheet எண்ணை தேர்வு செய்ததும் விபரங்கள் தானாக வரும்</li>
                <li><strong>Schemes</strong>: IFHRMS, CMCHIS, NQAS திட்டங்கள் மூலம் பணம் பெறுதல்</li>
                <li><strong>Final Status</strong>: Closed அல்லது Partially Adjusted என்று நிலை மாறும்</li>
              </ul>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================================
          REPORT DOWNLOAD CENTER MODAL (1. Pending Non-Settlement | 2. Settlement List)
          ========================================================================= */}
      {reportModalOpen && (
        <div className="report-modal-overlay">
          <div className="report-modal-dialog">
            <div className="report-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Download size={22} color="#0f4c81" />
                <h3 style={{ margin: 0, color: "#0f4c81", fontSize: "1.25rem" }}>
                  Petty Cash Reports & Downloads (அறிக்கைகள் பதிவிறக்கம்)
                </h3>
              </div>
              <button className="btn-close-modal" onClick={() => setReportModalOpen(false)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "#64748b" }}>
                <X size={20} />
              </button>
            </div>

            <div className="report-modal-body">
              
              {/* Report 1 Card: Pending Non-Settlement */}
              <div className="report-card-item pending-card">
                <div className="report-card-info">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span className="report-badge-red">1</span>
                    <h4 style={{ margin: 0, color: "#b91c1c" }}>1. Pending (Non-Settlement) Report</h4>
                  </div>
                  <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                    நிலுவை பட்டியல் — Voucher சமர்ப்பிக்கப்படாத அல்லது தீர்வு செய்யப்படாத Due Sheet விபரங்கள்
                  </p>
                  <div className="report-stats-pill red">
                    {getPendingDueSheets().length} Records &nbsp;|&nbsp; Net Pending: ₹ {formatCurrency(getPendingDueSheets().reduce((s, ds) => s + Math.max(0, parseFloat(ds.expenditureAmount || 0) - parseFloat(ds.amountReceivedFrom || 0)), 0))}
                  </div>
                </div>
                <div className="report-card-actions">
                  <button className="btn-download-pdf red" onClick={handleDownloadPendingPDF}>
                    <FileText size={15} /> Download PDF
                  </button>
                  <button className="btn-download-excel" onClick={handleDownloadPendingExcel}>
                    <Download size={15} /> Download Excel
                  </button>
                </div>
              </div>

              {/* Report 2 Card: Settlement List */}
              <div className="report-card-item settlement-card">
                <div className="report-card-info">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span className="report-badge-green">2</span>
                    <h4 style={{ margin: 0, color: "#15803d" }}>2. Settlement List Report</h4>
                  </div>
                  <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                    முடிக்கப்பட்ட தீர்வு பட்டியல் — IFHRMS / CMCHIS / NQAS மூலம் தொகை பெறப்பட்டு முடிக்கப்பட்டவை
                  </p>
                  <div className="report-stats-pill green">
                    {getSettledDueSheets().length} Records &nbsp;|&nbsp; Total Settled: ₹ {formatCurrency(getSettledDueSheets().reduce((s, ds) => s + parseFloat(ds.amountReceivedFrom || 0), 0))}
                  </div>
                </div>
                <div className="report-card-actions">
                  <button className="btn-download-pdf green" onClick={handleDownloadSettlementPDF}>
                    <FileText size={15} /> Download PDF
                  </button>
                  <button className="btn-download-excel" onClick={handleDownloadSettlementExcel}>
                    <Download size={15} /> Download Excel
                  </button>
                </div>
              </div>

              {/* Report 3 Card: Master Register */}
              <div className="report-card-item master-card">
                <div className="report-card-info">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span className="report-badge-blue">3</span>
                    <h4 style={{ margin: 0, color: "#0f4c81" }}>3. Complete Due Sheet Master Register</h4>
                  </div>
                  <p style={{ margin: "4px 0 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                    முழு பதிவேடு — Payment, Invoices & Settlement அடங்கிய அனைத்து பதிவுகளின் விரிவான அறிக்கை
                  </p>
                  <div className="report-stats-pill blue">
                    {filteredDueSheets.length} Records &nbsp;|&nbsp; Grand Total: ₹ {formatCurrency(totalPaymentExpenditure)}
                  </div>
                </div>
                <div className="report-card-actions">
                  <button className="btn-download-pdf blue" onClick={handleDownloadMasterPDF}>
                    <FileText size={15} /> Master PDF
                  </button>
                  <button className="btn-download-excel" onClick={handleExportCSV}>
                    <Download size={15} /> Master Excel
                  </button>
                </div>
              </div>

            </div>

            <div className="report-modal-footer">
              <button className="action-outline-btn" onClick={() => setReportModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: INVOICE MAP (Opened by Map button from Register or 1st Input)
          ========================================================================= */}
      {mapModalOpen && activeModalDueSheet && (
        <div className="invoice-modal-overlay">
          <div className="invoice-modal-content">
            <div className="invoice-modal-header">
              <h3>
                <MapPin size={18} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
                Invoice Mapping — {activeModalDueSheet.dueSheetNo} ({activeModalDueSheet.details})
              </h3>
              <button className="modal-close-btn" onClick={() => setMapModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-modal-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                  Advance Payment Given: <strong style={{ color: '#dc2626' }}>₹ {parseFloat(activeModalDueSheet.expenditureAmount || 0).toLocaleString()}</strong>
                </span>
                <button className="btn-add-row" onClick={handleModalAddRow}>
                  <Plus size={14} /> Add Row
                </button>
              </div>

              <div className="stage-table-wrapper">
                <table className="stage-input-table">
                  <thead>
                    <tr>
                      <th>Company Name</th>
                      <th>Invoice Date</th>
                      <th>Invoice No.</th>
                      <th>Invoice Amount (₹)</th>
                      <th>
                        <div>வவுச்சர் நிலுவை</div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 'normal', opacity: 0.9 }}>Voucher Balance (₹)</div>
                      </th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(!activeModalDueSheet.invoices || activeModalDueSheet.invoices.length === 0) ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>
                          No invoice rows. Click <strong>Add Row</strong>.
                        </td>
                      </tr>
                    ) : (
                      activeModalDueSheet.invoices.map((inv, idx) => (
                        <tr key={inv.id || idx}>
                          <td>
                            <input 
                              type="text" 
                              placeholder="Company name"
                              value={inv.companyName}
                              onChange={(e) => handleModalInvoiceChange(idx, 'companyName', e.target.value)}
                            />
                          </td>
                          <td>
                            <input 
                              type="date" 
                              value={inv.invoiceDate}
                              onChange={(e) => handleModalInvoiceChange(idx, 'invoiceDate', e.target.value)}
                            />
                          </td>
                          <td>
                            <input 
                              type="text" 
                              placeholder="Inv #"
                              value={inv.invoiceNo}
                              onChange={(e) => handleModalInvoiceChange(idx, 'invoiceNo', e.target.value)}
                              style={{ width: '80px' }}
                            />
                          </td>
                          <td>
                            <input 
                              type="number" 
                              step="1"
                              placeholder="0.00"
                              value={inv.invoiceAmount}
                              onChange={(e) => handleModalInvoiceChange(idx, 'invoiceAmount', e.target.value)}
                              style={{ textAlign: 'right', fontWeight: 'bold' }}
                            />
                          </td>
                          <td className="text-right currency-bal" style={{ backgroundColor: '#f0fdf4', color: '#166534', fontWeight: 'bold', fontSize: '1rem' }}>
                            ₹ {getModalRowBalance(idx).toLocaleString('en-IN')}
                          </td>
                          <td className="text-center">
                            <button className="btn-delete-row" onClick={() => handleModalDeleteRow(idx)} title="Delete row">
                              <Trash2 size={13} /> Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="invoice-modal-footer">
              <button className="action-outline-btn" onClick={() => setMapModalOpen(false)}>
                Cancel
              </button>
              <button className="btn-save-stage" onClick={handleSaveModalInvoices}>
                <Save size={15} /> Save Invoice Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: CASH ADVANCE FORM (Printable Voucher matching Screenshot 2)
          ========================================================================= */}
      {voucherModalOpen && (
        <div className="invoice-modal-overlay">
          <div className="invoice-modal-content" style={{ maxWidth: '850px' }}>
            <div className="invoice-modal-header" style={{ backgroundColor: '#1e293b' }}>
              <h3>
                <Receipt size={18} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
                Cash Advance Form (Official Voucher)
              </h3>
              <button className="modal-close-btn" onClick={() => setVoucherModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-modal-body">
              <div className="cash-advance-form-container printable-voucher" id="cash-advance-printable">
                <h2>CASH ADVANCE FORM</h2>

                <div className="advance-form-row">
                  <span className="advance-form-label">Date</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.date}
                    onChange={(e) => setVoucherData({ ...voucherData, date: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Name</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.name}
                    onChange={(e) => setVoucherData({ ...voucherData, name: e.target.value })}
                  />
                  <span style={{ margin: '0 10px', fontWeight: 'bold' }}>Employee Code:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    style={{ flex: '0.6' }}
                    value={voucherData.employeeCode}
                    onChange={(e) => setVoucherData({ ...voucherData, employeeCode: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Designation</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.designation}
                    onChange={(e) => setVoucherData({ ...voucherData, designation: e.target.value })}
                  />
                  <span style={{ margin: '0 10px', fontWeight: 'bold' }}>Department:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    style={{ flex: '0.8' }}
                    value={voucherData.department}
                    onChange={(e) => setVoucherData({ ...voucherData, department: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Requested Amount</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    style={{ fontWeight: 'bold' }}
                    value={voucherData.requestedAmount}
                    onChange={(e) => setVoucherData({ ...voucherData, requestedAmount: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Purpose of Cash Advance</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.purposeOfCashAdvance}
                    onChange={(e) => setVoucherData({ ...voucherData, purposeOfCashAdvance: e.target.value })}
                  />
                </div>

                <div className="advance-form-declaration">
                  "வழங்கப்பட்ட தற்காலிக முன்பணத்திற்கு (Temporary Advance) உரிய Voucher / Receipt-களை முன்பணம் வழங்கப்பட்ட நாளிலிருந்து 10 நாட்களுக்குள் கட்டாயமாக சமர்ப்பிக்க வேண்டும்."
                </div>

                <div className="advance-form-row" style={{ marginTop: '20px' }}>
                  <span className="advance-form-label">Employee's Signature</span>
                  <span className="advance-form-colon">:</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #000000', height: '24px' }}></div>
                </div>

                <div className="advance-form-section-title">
                  REPAYMENT DETAILS: Payroll Deduction
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Monthly</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    style={{ maxWidth: '120px' }}
                    value={voucherData.monthly}
                    onChange={(e) => setVoucherData({ ...voucherData, monthly: e.target.value })}
                  />
                  <span style={{ margin: '0 16px', fontWeight: 'bold' }}>Amount:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    style={{ fontWeight: 'bold' }}
                    value={voucherData.monthlyAmount}
                    onChange={(e) => setVoucherData({ ...voucherData, monthlyAmount: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Started from</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.startedFrom}
                    onChange={(e) => setVoucherData({ ...voucherData, startedFrom: e.target.value })}
                  />
                  <span style={{ margin: '0 16px', fontWeight: 'bold' }}>up to:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.upTo}
                    onChange={(e) => setVoucherData({ ...voucherData, upTo: e.target.value })}
                  />
                </div>

                <div className="advance-form-row">
                  <span className="advance-form-label">Others</span>
                  <span className="advance-form-colon">:</span>
                  <input 
                    type="text" 
                    className="advance-form-input" 
                    value={voucherData.others}
                    onChange={(e) => setVoucherData({ ...voucherData, others: e.target.value })}
                  />
                </div>

                <div className="signatures-block">
                  <div>Employee's Sign</div>
                  <div>Account's Sign</div>
                  <div>Gen. Manager's Approval</div>
                  <div>Head of Department</div>
                </div>

                <div className="sig-date-row">
                  <span style={{ fontWeight: 'bold', width: '80px' }}>Date:</span>
                  <div style={{ width: '200px', borderBottom: '1px dotted #000000' }}></div>
                  <span style={{ fontWeight: 'bold', width: '80px', marginLeft: 'auto' }}>Date:</span>
                  <div style={{ width: '200px', borderBottom: '1px dotted #000000' }}></div>
                </div>

              </div>
            </div>

            <div className="invoice-modal-footer">
              <button className="action-outline-btn" onClick={() => setVoucherModalOpen(false)}>
                Close
              </button>
              <button 
                className="btn-save-stage" 
                style={{ backgroundColor: '#dc2626' }}
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print Voucher
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ManagerDueSheetRegister;
