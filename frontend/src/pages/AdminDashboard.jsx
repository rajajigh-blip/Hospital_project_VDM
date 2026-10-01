import React, { useState, useEffect, useRef } from 'react';
import RunningTicker from '../components/dashboard/RunningTicker';
import { 
  LayoutDashboard, 
  UserPlus, 
  BedDouble, 
  FolderHeart, 
  DoorOpen, 
  ClipboardCheck, 
  UtensilsCrossed, 
  ClipboardList, 
  Archive, 
  BarChart3, 
  Settings, 
  Power, 
  LogOut, 
  CheckCircle2, 
  Activity, 
  Users, 
  Menu, 
  X,
  ChevronDown,
  ChevronRight,
  Banknote,
  UserCheck,
  Copy,
  ArrowRightCircle,
  Search,
  RotateCcw,
  Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import AdmissionReport from '../components/reports/AdmissionReport';
import DietReport from '../components/reports/DietReport';
import DischargeReport from '../components/reports/DischargeReport';
import { DIET_ITEM_MASTER, calculateDietSupplies, getStoredContractors, getStoredDietItems } from '../utils/activePatientsHelper';
import MonthlyDietSheetModal from '../components/diet/MonthlyDietSheetModal';
import FoodItemSupplierModal from '../components/diet/FoodItemSupplierModal';


const OCCUPATION_OPTIONS = {
  "Student": ["School Student", "College Student", "Diploma Student", "Coaching / Training"],
  "Government Employee": ["Clerk", "Officer", "Police", "Teacher (Govt)", "Healthcare Worker (Govt)", "Defense / Army"],
  "Private Employee": ["Software Engineer", "IT Support", "HR", "Sales Executive", "Accountant", "Factory Worker", "Nurse (Private)"],
  "Self-Employed": ["Freelancer", "Consultant", "Driver (Own vehicle)", "Electrician", "Plumber", "Mechanic"],
  "Business": ["Shop Owner", "Small Business", "Trader", "Entrepreneur", "Wholesale Dealer"],
  "Farmer": ["Small Farmer", "Large Farmer", "Agricultural Labor"],
  "Daily Wage Worker": ["Construction Worker", "Helper", "Cleaner", "Loader"],
  "Unemployed": ["No Occupation"],
  "Retired": ["Retired Govt Employee", "Retired Private Employee"],
  "Homemaker": ["Housewife", "Househusband"],
  "Professional": ["Doctor", "Lawyer", "Engineer", "Chartered Accountant", "Teacher (Private)"],
  "Others": ["Other"]
};

const FILTER_COLUMNS = {
  'RECORDS': ['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth', 'Birth Weight', 'Length', 'Head Circumference', 'Delivery Type', 'Place of Birth', 'Address', 'Status'],
  'ACTIVE_PATIENTS': ['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth', 'Birth Weight', 'Length', 'Head Circumference', 'Delivery Type', 'Place of Birth', 'Address'],
  'TEMPORARY_ACTIVE_PATIENTS': ['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth', 'Birth Weight', 'Length', 'Head Circumference', 'Delivery Type', 'Place of Birth', 'Address'],
  'DISCHARGE_RECORDS': ['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth', 'Birth Weight', 'Length', 'Head Circumference', 'Delivery Type', 'Place of Birth', 'Address', 'Discharge Type', 'Discharge Ward', 'Summary'],
  'DESTINATION_RECORDS': ['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth', 'Birth Weight', 'Length', 'Head Circumference', 'Delivery Type', 'Place of Birth', 'Address']
};

export const LIVE_REPORT_WARDS = [
  { id: 'M1', label: 'M1', fullName: 'Male Ward-1', color: '#16a34a' },
  { id: 'M2', label: 'M2', fullName: 'Male Ward-2', color: '#ef4444' },
  { id: 'F1', label: 'F1', fullName: 'Female Ward-1', color: '#7c3aed' },
  { id: 'F2', label: 'F2', fullName: 'Female Ward-2', color: '#2563eb' },
  { id: 'CH', label: 'CH', fullName: 'Children Ward', color: '#f97316' },
  { id: 'Lab.W', label: 'Lab.W', fullName: 'Labour Ward', color: '#06b6d4' },
  { id: 'Eye', label: 'Eye', fullName: 'Eye Ward', color: '#ec4899' },
  { id: 'CMCHIS M', label: 'CMCHIS M', fullName: 'CMCHIS Male Ward', color: '#1d4ed8' },
  { id: 'CMCHIS F', label: 'CMCHIS F', fullName: 'CMCHIS Female Ward', color: '#6366f1' },
  { id: 'AE (HD)', label: 'AE (HD)', fullName: 'Dialysis Patient admitted in AE Ward', color: '#166534' },
  { id: 'PS', label: 'PS', fullName: 'PS Ward', color: '#b45309' },
  { id: 'SNCU', label: 'SNCU', fullName: 'SNCU', color: '#64748b' }
];

export const findLiveReportWard = (wardStr) => {
  if (!wardStr) return null;
  const s = wardStr.toString().trim().toLowerCase().replace(/[\s\-_.]/g, '');
  if (s.includes('sncu')) return LIVE_REPORT_WARDS.find(w => w.id === 'SNCU');
  if (s === 'ps' || s.startsWith('ps') || s.includes('plasticsurgery')) return LIVE_REPORT_WARDS.find(w => w.id === 'PS');
  if (s.includes('dialysis') || s.includes('hd') || s.includes('ae')) return LIVE_REPORT_WARDS.find(w => w.id === 'AE (HD)');
  if (s.includes('cmchis')) {
    if (s.includes('female') || s.endsWith('f') || s.includes('fem')) return LIVE_REPORT_WARDS.find(w => w.id === 'CMCHIS F');
    return LIVE_REPORT_WARDS.find(w => w.id === 'CMCHIS M');
  }
  if (s.includes('labour') || s.includes('labor') || s === 'labw') return LIVE_REPORT_WARDS.find(w => w.id === 'Lab.W');
  if (s.includes('child') || s === 'ch') return LIVE_REPORT_WARDS.find(w => w.id === 'CH');
  if (s.includes('eye')) return LIVE_REPORT_WARDS.find(w => w.id === 'Eye');
  if (s.includes('female')) {
    if (s.includes('2') || s === 'f2') return LIVE_REPORT_WARDS.find(w => w.id === 'F2');
    return LIVE_REPORT_WARDS.find(w => w.id === 'F1');
  }
  if (s === 'f1') return LIVE_REPORT_WARDS.find(w => w.id === 'F1');
  if (s === 'f2') return LIVE_REPORT_WARDS.find(w => w.id === 'F2');
  if (s.includes('male')) {
    if (s.includes('2') || s === 'm2') return LIVE_REPORT_WARDS.find(w => w.id === 'M2');
    return LIVE_REPORT_WARDS.find(w => w.id === 'M1');
  }
  if (s === 'm1') return LIVE_REPORT_WARDS.find(w => w.id === 'M1');
  if (s === 'm2') return LIVE_REPORT_WARDS.find(w => w.id === 'M2');
  return null;
};

// 156 Verified Active IP Numbers provided by GH Administration
const VERIFIED_ACTIVE_156_SET = new Set([
  "2026-26764",
  "2026-26766",
  "2026-26805",
  "2026-26780",
  "2026-26439",
  "2026-26498",
  "2026-26440",
  "2026-26409",
  "2026-25949",
  "2026-26927",
  "2026-26899",
  "2026-26079",
  "2026-26468",
  "2026-26740",
  "2026-26648",
  "2026-26640",
  "2026-26107",
  "2026-25775",
  "2026-25857",
  "2026-24775",
  "2026-27037",
  "2026-27031",
  "2026-26889",
  "2026-26722",
  "2026-26804",
  "2026-26750",
  "2026-26747",
  "2026-26741",
  "2026-26717",
  "2026-26675",
  "2026-22816",
  "2026-26389",
  "2026-26295",
  "2026-26051",
  "2026-26567",
  "2026-26664",
  "2026-25039",
  "2026-2149",
  "2026-27004",
  "2026-27168",
  "2026-27174",
  "2026-26846",
  "2026-26045",
  "2026-25642",
  "2026-25171",
  "2026-27200",
  "2026-27134",
  "2026-27162",
  "2026-27166",
  "2026-27181",
  "2026-27204",
  "2026-27279",
  "2026-27138",
  "2026-27465",
  "2026-27121",
  "2026-26913",
  "2026-26670",
  "2026-27135",
  "2026-27088",
  "2026-27070",
  "2026-27024",
  "2026-27053",
  "2026-26632",
  "2026-27175",
  "2026-27182",
  "2026-27169",
  "2026-27184",
  "2026-27183",
  "2026-27167",
  "2026-27154",
  "2026-27150",
  "2026-27051",
  "2026-27017",
  "2026-26709",
  "2026-27047",
  "2026-26813",
  "2026-26941",
  "2026-27018",
  "2026-27043",
  "2026-27103",
  "2026-26605",
  "2026-27028",
  "2026-27065",
  "2026-26455",
  "2026-24326",
  "2026-27066",
  "2026-27113",
  "2026-27081",
  "2026-26975",
  "2026-26920",
  "2026-26843",
  "2026-26791",
  "2026-26989",
  "2026-26946",
  "2026-26762",
  "2026-26990",
  "2026-26943",
  "2026-26877",
  "2026-26770",
  "2026-26759",
  "2026-26857",
  "2026-26806",
  "2026-27262",
  "2026-27272",
  "2026-27273",
  "2026-27246",
  "2026-27241",
  "2026-27240",
  "2026-27221",
  "2026-27170",
  "2026-27159",
  "2026-26478",
  "2026-27152",
  "2026-27069",
  "2026-27029",
  "2026-27050",
  "2026-26981",
  "2026-26945",
  "2026-26875",
  "2026-26897",
  "2026-26674",
  "2026-26853",
  "2026-26814",
  "2026-25419",
  "2026-26524",
  "2026-27314",
  "2026-27315",
  "2026-27316",
  "2026-27317",
  "2026-27318",
  "2026-27319",
  "2026-27320",
  "2026-27321",
  "2026-27322",
  "2026-27323",
  "2026-27324",
  "2026-27325",
  "2026-27326",
  "2026-27327",
  "2026-27328",
  "2026-27329",
  "2026-27330",
  "2026-27331",
  "2026-27332",
  "2026-27333",
  "2026-27334",
  "2026-27335",
  "2026-27336",
  "2026-27337",
  "2026-27338",
  "2026-27339",
  "2026-27340",
  "2026-27341",
  "2026-27342",
  "2026-27343"
]);

// Check if a patient is in the verified active list or is a new admission (>= 27339)
const isTrueActivePatient = (p) => {
  if (!p) return false;
  const id = String(p.patientId || p.customPatientId || '').trim();
  if (VERIFIED_ACTIVE_156_SET.has(id)) return true;
  const seq = parseInt(id.split('-')[1] || '0', 10);
  return seq >= 27339; // Any new admissions
};

// Helper to parse patientId like '2026-27272' for numeric operations
const parsePatientId = (id) => {
  if (!id) return { year: 0, seq: 0 };
  const parts = String(id).trim().split('-');
  if (parts.length === 2) {
    return { year: parseInt(parts[0], 10) || 0, seq: parseInt(parts[1], 10) || 0 };
  }
  return { year: 0, seq: parseInt(id, 10) || 0 };
};

// Helper to parse IP from patient object or ID string
const parsePatientIp = (patientOrId) => {
  if (!patientOrId) return { year: 0, seq: 0 };
  if (typeof patientOrId === 'object') {
    return parsePatientId(patientOrId.patientId || patientOrId.customPatientId || patientOrId.id || '');
  }
  return parsePatientId(patientOrId);
};

const ALLOWED_WARDS = [
  'Male Ward-1',
  'Male Ward-2',
  'Female Ward-1',
  'Female Ward-2',
  'Children Ward',
  'Labour Ward',
  'Eye Ward',
  'CMCHIS Male Ward',
  'CMCHIS Female Ward',
  'Dialysis Patient admitted in AE Ward',
  'PS Ward',
  'SNCU'
];

const DUPLICATE_SEARCH_FIELDS = [
  'Patient ID',
  'Name',
  'Age',
  'Gender',
  'Case Type',
  'AR No',
  'Aadhar No',
  'Mobile',
  'Ward',
  'Admission Date',
  'Admission Time',
  'Discharge Number',
  'Discharge Date',
  'Discharge Time',
  'Occupation',
  'Income',
  'Relation Name',
  "Mother's Admission IP No",
  'Baby Gender',
  'Date of Birth',
  'Time of Birth',
  'Birth Weight',
  'Length',
  'Head Circumference',
  'Delivery Type',
  'Place of Birth',
  'Address'
];

import indiaData from '../utils/states-and-districts.json';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import './AdminDashboard.css';
import tnLogo from '../../asserts/tn_logo.jpg';
import TimeInput12Hour from '../components/TimeInput12Hour';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';

const STREETS = [
  "நடுத்தெரு",
  "வடக்கு தெரு",
  "தெற்கு தெரு",
  "கிழக்கு தெரு",
  "மேற்கு தெரு",
  "கோவில் தெரு",
  "அம்மன் கோவில் தெரு",
  "மாரியம்மன் கோவில் தெரு",
  "பிள்ளையார் கோவில் தெரு",
  "மோட்டு தெரு"
];

let globalServerTimeOffsetMs = 0;

// Reusable grab-to-scroll wrapper for wide tables with left/right scroll arrow overlay buttons
const DragScrollContainer = ({ children, className, style }) => {
  const containerRef = React.useRef(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);
  const [isLeftHovered, setIsLeftHovered] = React.useState(false);
  const [isRightHovered, setIsRightHovered] = React.useState(false);
  const [isUpHovered, setIsUpHovered] = React.useState(false);
  const [isDownHovered, setIsDownHovered] = React.useState(false);

  const checkScroll = () => {
    const container = containerRef.current;
    if (container) {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      // Show left arrow if we are not at the very beginning (give 5px tolerance)
      setCanScrollLeft(scrollLeft > 5);
      // Show right arrow if we are not at the very end
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 5);
    }
  };

  React.useEffect(() => {
    const container = containerRef.current;
    if (container) {
      // Check scroll initially
      checkScroll();
      
      // Add event listeners
      window.addEventListener('resize', checkScroll);
      container.addEventListener('scroll', checkScroll);
      
      // Observe child changes to recalculate when table content/data updates
      const observer = new MutationObserver(checkScroll);
      observer.observe(container, { childList: true, subtree: true });

      return () => {
        window.removeEventListener('resize', checkScroll);
        container.removeEventListener('scroll', checkScroll);
        observer.disconnect();
      };
    }
  }, []);

  const handleMouseDown = (e) => {
    const container = containerRef.current;
    if (!container) return;

    // Ignore interactive elements
    const target = e.target;
    if (
      target.tagName === 'BUTTON' ||
      target.tagName === 'INPUT' ||
      target.tagName === 'SELECT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'A' ||
      target.closest('button') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest('textarea') ||
      target.closest('a')
    ) {
      return;
    }

    if (e.button !== 0) return; // Left click only

    container.style.cursor = 'grabbing';
    
    const startX = e.pageX - container.offsetLeft;
    const scrollLeft = container.scrollLeft;

    const handleMouseMove = (moveEvent) => {
      const x = moveEvent.pageX - container.offsetLeft;
      const walk = (x - startX) * 1.5; // Drag speed multiplier
      
      if (Math.abs(x - startX) > 3) {
        container.style.userSelect = 'none'; // Prevent text selection highlight during active drag
        moveEvent.preventDefault();
      }
      container.scrollLeft = scrollLeft - walk;
    };

    const handleMouseUp = () => {
      container.style.cursor = 'grab';
      container.style.removeProperty('user-select');
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };


  const scrollLeftBtn = () => {
    const container = containerRef.current;
    if (container) {
      container.scrollBy({ left: -350, behavior: 'smooth' });
    }
  };

  const scrollRightBtn = () => {
    const container = containerRef.current;
    if (container) {
      container.scrollBy({ left: 350, behavior: 'smooth' });
    }
  };

  const scrollUpBtn = () => {
    window.scrollBy({ top: -350, behavior: 'smooth' });
    if (containerRef.current) {
      containerRef.current.scrollBy({ top: -300, behavior: 'smooth' });
    }
  };

  const scrollDownBtn = () => {
    window.scrollBy({ top: 350, behavior: 'smooth' });
    if (containerRef.current) {
      containerRef.current.scrollBy({ top: 300, behavior: 'smooth' });
    }
  };

  const btnRedBaseStyle = {
    position: 'absolute',
    zIndex: 25,
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    backgroundColor: '#ef4444',
    border: '2px solid #b91c1c',
    boxShadow: '0 4px 12px rgba(220, 38, 38, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    fontSize: '1.05rem',
    fontWeight: 'bold',
    color: '#ffffff',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    outline: 'none',
    userSelect: 'none',
    boxSizing: 'border-box'
  };

  return (
    <div className="drag-scroll-wrapper" style={{ position: 'relative', width: '100%' }}>
      {/* 1. Red Left Scroll Button (Left Side) */}
      <button
        type="button"
        onClick={scrollLeftBtn}
        onMouseEnter={() => setIsLeftHovered(true)}
        onMouseLeave={() => setIsLeftHovered(false)}
        className="scroll-btn scroll-btn-left no-print"
        style={{
          ...btnRedBaseStyle,
          left: '8px',
          top: '50%',
          transform: isLeftHovered ? 'translateY(-50%) scale(1.18)' : 'translateY(-50%)',
          backgroundColor: isLeftHovered ? '#dc2626' : '#ef4444',
          borderColor: '#991b1b',
          boxShadow: isLeftHovered ? '0 6px 18px rgba(185, 28, 28, 0.65)' : '0 4px 12px rgba(220, 38, 38, 0.45)'
        }}
        title="Scroll Left / இடதுபுறம் நகர்த்த"
      >
        ◀
      </button>

      {/* Scrollable Container */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        className={className}
        style={{
          overflowX: 'auto',
          cursor: 'grab',
          scrollbarWidth: 'thin',
          ...style
        }}
      >
        {children}
      </div>

      {/* 2. Red Right Scroll Button (Right Side) */}
      <button
        type="button"
        onClick={scrollRightBtn}
        onMouseEnter={() => setIsRightHovered(true)}
        onMouseLeave={() => setIsRightHovered(false)}
        className="scroll-btn scroll-btn-right no-print"
        style={{
          ...btnRedBaseStyle,
          right: '8px',
          top: '50%',
          transform: isRightHovered ? 'translateY(-50%) scale(1.18)' : 'translateY(-50%)',
          backgroundColor: isRightHovered ? '#dc2626' : '#ef4444',
          borderColor: '#991b1b',
          boxShadow: isRightHovered ? '0 6px 18px rgba(185, 28, 28, 0.65)' : '0 4px 12px rgba(220, 38, 38, 0.45)'
        }}
        title="Scroll Right / வலதுபுறம் நகர்த்த"
      >
        ▶
      </button>

      {/* 3. Red Above/Up Scroll Button (Bottom Right) */}
      <button
        type="button"
        onClick={scrollUpBtn}
        onMouseEnter={() => setIsUpHovered(true)}
        onMouseLeave={() => setIsUpHovered(false)}
        className="scroll-btn scroll-btn-up no-print"
        style={{
          ...btnRedBaseStyle,
          right: '54px',
          bottom: '8px',
          transform: isUpHovered ? 'scale(1.18)' : 'scale(1)',
          backgroundColor: isUpHovered ? '#dc2626' : '#ef4444',
          borderColor: '#991b1b',
          boxShadow: isUpHovered ? '0 6px 18px rgba(185, 28, 28, 0.65)' : '0 4px 12px rgba(220, 38, 38, 0.45)'
        }}
        title="Scroll Up (Above Side) / மேலே செல்ல"
      >
        ▲
      </button>

      {/* 4. Red Under/Down Scroll Button (Bottom Right) */}
      <button
        type="button"
        onClick={scrollDownBtn}
        onMouseEnter={() => setIsDownHovered(true)}
        onMouseLeave={() => setIsDownHovered(false)}
        className="scroll-btn scroll-btn-down no-print"
        style={{
          ...btnRedBaseStyle,
          right: '8px',
          bottom: '8px',
          transform: isDownHovered ? 'scale(1.18)' : 'scale(1)',
          backgroundColor: isDownHovered ? '#dc2626' : '#ef4444',
          borderColor: '#991b1b',
          boxShadow: isDownHovered ? '0 6px 18px rgba(185, 28, 28, 0.65)' : '0 4px 12px rgba(220, 38, 38, 0.45)'
        }}
        title="Scroll Down (Under Side) / கீழே செல்ல"
      >
        ▼
      </button>
    </div>
  );
};

const TALUKS_BY_DISTRICT = {
  "Cuddalore": [
    "Bhuvanagiri",
    "Chidambaram",
    "Cuddalore",
    "Kattumannarkoil",
    "Kurinjipadi",
    "Panruti",
    "Srimushnam",
    "Tittakudi",
    "Veppur",
    "Virudhachalam"
  ]
};

const VILLAGES_BY_TALUK = {
  "Bhuvanagiri": [
    "Bhuvanagiri",
    "Melbhuvanagiri",
    "Sathiyathope",
    "Porto Novo",
    "Lalpet",
    "Vadakkumelur",
    "Kumarakudi",
    "Keerapalayam"
  ],
  "Chidambaram": [
    "Chidambaram",
    "Annamalai Nagar",
    "Killai",
    "Porto Novo",
    "Pichavaram",
    "Lalpet",
    "Melbhuvanagiri",
    "Bhuvanagiri"
  ],
  "Cuddalore": [
    "Cuddalore",
    "Nellikuppam",
    "Thirupapuliyur",
    "Pachankuppam",
    "Kondur",
    "Padirikuppam",
    "Vanamadevi",
    "Capper Hills",
    "Karaikadu"
  ],
  "Kattumannarkoil": [
    "Kattumannarkoil",
    "Lalpet",
    "Muttam",
    "Chettikulam",
    "Kandamangalam",
    "Kollidam",
    "Veeranandapuram",
    "Ammeri"
  ],
  "Kurinjipadi": [
    "Kurinjipadi",
    "Vadalur",
    "Neyveli",
    "Keezharungunam",
    "Thondamanatham",
    "Kallakkurichi",
    "Karunguzhi",
    "Alapakkam"
  ],
  "Panruti": [
    "Panruti",
    "Kadampuliyur",
    "Melpattampakkam",
    "Thorapadi",
    "Keezhakungupattu",
    "Semmedu"
  ],
  "Srimushnam": [
    "Srimushnam",
    "Kavanur",
    "Nandimangalam",
    "Rajendrapatnam",
    "Solatharam",
    "Gandarvakottai",
    "Palayajayamkondam"
  ],
  "Tittakudi": [
    "Tittakudi",
    "Pennadam",
    "Mangalur",
    "Ramanatham",
    "Toludur",
    "Avinangudi",
    "Asanur",
    "Nallur"
  ],
  "Veppur": [
    "Veppur",
    "Nallur",
    "Sirunesalur",
    "Asanur",
    "Adari",
    "Karnatham",
    "Perunesalur",
    "Pilimisai"
  ],
  "Virudhachalam": [
    "Virudhachalam",
    "Aladi",
    "Karuveppilankurichi",
    "Kuppanatham",
    "Mangalampettai",
    "Pennadam",
    "Karnatham",
    "Pu.Maligaimedu",
    "Rajendrapatnam",
    "Sathiyavadi",
    "Sirunesalur",
    "Vijayamanagaram",
    "Vathanur",
    "Ko.Adhanur",
    "Gudalur",
    "Kargudal",
    "Nallur",
    "Mangalur"
  ]
};

const CustomDropdown = React.forwardRef(({ 
  name, 
  value, 
  onChange, 
  options = [], 
  placeholder, 
  onKeyDown, 
  required,
  onFocusNext,
  align = 'left',
  disabled
}, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filteredOptions, setFilteredOptions] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const isSelecting = useRef(false);

  useEffect(() => {
    setFilteredOptions((options || []).filter(opt => 
      opt.toLowerCase().includes((value || '').toLowerCase())
    ));
  }, [value, options]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleInputKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightedIndex(prev => {
        if (prev === -1) return 0;
        const next = prev + 4;
        return next < filteredOptions.length ? next : prev;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightedIndex(prev => {
        if (prev === -1) return 0;
        const next = prev - 4;
        return next >= 0 ? next : prev;
      });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightedIndex(prev => {
        if (prev === -1) return 0;
        const next = prev + 1;
        return next < filteredOptions.length ? next : prev;
      });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setIsOpen(true);
      setHighlightedIndex(prev => {
        if (prev === -1) return 0;
        const next = prev - 1;
        return next >= 0 ? next : prev;
      });
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        e.preventDefault();
        const selected = filteredOptions[highlightedIndex];
        onChange({ target: { name, value: selected } });
        setIsOpen(false);
        setHighlightedIndex(-1);
        if (onFocusNext) onFocusNext();
      } else {
        const typedVal = (value || '').trim();
        if (typedVal && options && options.length > 0) {
          const exactMatch = options.find(opt => opt.toLowerCase() === typedVal.toLowerCase());
          if (exactMatch && exactMatch !== value) {
            onChange({ target: { name, value: exactMatch } });
          }
        }
        setIsOpen(false);
        if (onKeyDown) onKeyDown(e);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    setHighlightedIndex(-1);
  };

  const selectOption = (opt) => {
    isSelecting.current = true;
    onChange({ target: { name, value: opt } });
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (onFocusNext) {
      setTimeout(onFocusNext, 50);
    }
    setTimeout(() => {
      isSelecting.current = false;
    }, 300);
  };

  return (
    <div className="custom-dropdown-container" ref={containerRef}>
      <input
        type="text"
        name={name}
        ref={ref}
        value={value}
        onChange={(e) => {
          onChange(e);
          if (disabled) return;
          setIsOpen(true);
        }}
        onBlur={(e) => {
          const blurredVal = e.target.value;
          setTimeout(() => {
            if (isSelecting.current) return;
            setIsOpen(false);
            const typedVal = (blurredVal || '').trim();
            if (typedVal && options && options.length > 0) {
              const exactMatch = options.find(opt => opt.toLowerCase() === typedVal.toLowerCase());
              if (exactMatch && exactMatch !== blurredVal) {
                onChange({ target: { name, value: exactMatch } });
              }
            }
          }, 200);
        }}
        onFocus={handleFocus}
        onKeyDown={handleInputKeyDown}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        className="custom-dropdown-input"
        disabled={disabled}
      />
      {isOpen && filteredOptions.length > 0 && (
        <ul className={`custom-dropdown-list ${align === 'right' ? 'align-right' : ''}`}>
          {filteredOptions.map((opt, index) => (
            <li
              key={opt}
              className={`custom-dropdown-item ${highlightedIndex === index ? 'selected' : ''}`}
              onClick={() => selectOption(opt)}
              onMouseEnter={() => setHighlightedIndex(index)}
              title={opt}
            >
              {opt}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

const AdminDashboard = ({ initialTab }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const tabFromQuery = searchParams.get('tab');
  const defaultInitialTab = initialTab || tabFromQuery || 'ADMISSION';
  const getCurrentDate = () => {
    const d = new Date(Date.now() + globalServerTimeOffsetMs);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
  };

  const getCurrentTime = () => {
    const d = new Date(Date.now() + globalServerTimeOffsetMs);
    return d.toTimeString().split(' ')[0].substring(0, 5);
  };

  const formatTime12Hour = (timeString) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    if (!hours || !minutes) return timeString;
    let h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12; // 0 becomes 12
    return `${h.toString().padStart(2, '0')}:${minutes} ${ampm}`;
  };

  const downloadAsExcel = async () => {
    try {
      let exportList = sortedFilteredPatients;

      // If there are multiple pages (or pagination active), fetch all matching master records from server
      if (patientsTotalPages > 1) {
        setLoadingRecords(true);
        const query = patientsQuery || '';
        const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=30000&query=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.content && data.content.length > 0) {
            let fullList = data.content;

            // If showMissingInRecordsTable is active, include missing records as well:
            const missingItems = missingIpData?.missingList || [];
            if (showMissingInRecordsTable && missingItems.length > 0) {
              const virtualMissingPatients = missingItems.map(m => ({
                id: `missing-${m.missingIpNumber}`,
                patientId: m.formattedIpNumber,
                patientName: '⚠️ [விடுபட்ட பதிவு - Missing IP]',
                age: '—',
                gender: '—',
                caseType: '—',
                arNo: '—',
                aadharNo: '—',
                mobileNo: '—',
                wardName: '—',
                admissionDate: m.approximateDate || '—',
                admissionTime: '—',
                dischargeNumber: '—',
                dischargeDate: '—',
                dischargeTime: '—',
                address: m.gapContext || 'விடுபட்ட IP எண்',
                status: 'MISSING',
                isMissingRecord: true
              }));
              fullList = [...fullList, ...virtualMissingPatients];
            }

            exportList = fullList.sort((a, b) => {
              const pA = parsePatientId(a.patientId);
              const pB = parsePatientId(b.patientId);
              if (pB.year !== pA.year) return pB.year - pA.year;
              return pB.seq - pA.seq;
            });
          }
        }
      }

      if (!exportList || exportList.length === 0) {
        alert('பதிவிறக்கம் செய்ய நோயாளிகள் பதிவுகள் இல்லை (No records to export).');
        return;
      }

      // Define the headers
      const headers = [
        'Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No',
        'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number', 'Discharge Date', 'Discharge Time',
        'Occupation', 'Income', 'Relation Name', 'Address', 'Status',
        "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth',
        'Birth Weight (Kg)', 'Length (cm)', 'Head Circumference (cm)', 'Delivery Type', 'Place of Birth'
      ];

      // Map the filtered patients to rows
      const rows = exportList.map(p => [
        p.patientId || '',
        p.patientName || '',
        p.age ?? '',
        p.gender || '',
        p.caseType || '',
        p.arNo || '',
        p.aadharNo || '',
        p.mobileNo || '',
        p.wardName || '',
        p.admissionDate || '',
        p.admissionTime ? formatTime12Hour(p.admissionTime) : '',
        p.dischargeNumber || '',
        p.dischargeDate || '',
        p.dischargeTime ? formatTime12Hour(p.dischargeTime) : '',
        p.occupation || '',
        p.income || '',
        p.motherName || '',
        p.address || '',
        p.status || '',
        p.motherIpNo || '',
        p.isNewborn ? (p.gender || '') : '',
        p.dateOfBirth || '',
        p.timeOfBirth || '',
        p.birthWeight || '',
        p.babyLength || '',
        p.headCircumference || '',
        p.deliveryType || '',
        p.placeOfBirth || ''
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Master Admissions");
      const dateStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Filtered_Patients_${dateStr}.xlsx`);
    } catch (err) {
      console.error('Error downloading Excel:', err);
      alert('Excel பதிவிறக்குவதில் பிழை ஏற்பட்டது: ' + err.message);
    } finally {
      setLoadingRecords(false);
    }
  };

  const downloadRangeAsExcel = async () => {
    try {
      setLoadingRecords(true);
      const effectiveQuery = getRangePrefix(selectedIpRange);
      let fullList = [];
      try {
        const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-ip-range/all?from=${selectedIpRange.from}&to=${selectedIpRange.to}`);
        if (res.ok) {
          fullList = await res.json();
        }
      } catch (e) {}

      if (!fullList || fullList.length === 0) {
        const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=1000&query=${encodeURIComponent(effectiveQuery)}`);
        if (res.ok) {
          const data = await res.json();
          fullList = data.content || [];
        }
      }

      fullList = (fullList || []).filter(p => {
        const parsed = parsePatientId(p.patientId);
        return parsed.seq >= selectedIpRange.from && parsed.seq <= selectedIpRange.to;
      }).sort((a, b) => {
        const seqA = parsePatientId(a.patientId).seq;
        const seqB = parsePatientId(b.patientId).seq;
        return seqA - seqB;
      });

      const headers = [
        'Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No', 'Aadhar No',
        'Mobile', 'Ward', 'Admission Date', 'Admission Time', 'Discharge Number',
        'Discharge Date', 'Discharge Time', 'Occupation', 'Income', 'Relation Name', 'Address', 'Status'
      ];

      const rows = fullList.map(p => [
        p.patientId || '',
        p.patientName || '',
        p.age ?? '',
        p.gender || '',
        p.caseType || '',
        p.arNo || '',
        p.aadharNo || '',
        p.mobileNo || '',
        p.wardName || '',
        p.admissionDate || '',
        p.admissionTime ? formatTime12Hour(p.admissionTime) : '',
        p.dischargeNumber || '',
        p.dischargeDate || '',
        p.dischargeTime ? formatTime12Hour(p.dischargeTime) : '',
        p.occupation || '',
        p.income || '',
        p.motherName || '',
        p.address || '',
        p.status || ''
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, `Range_${selectedIpRange.from}_${selectedIpRange.to}`);
      XLSX.writeFile(workbook, `Patient_Records_${selectedIpRange.from}_to_${selectedIpRange.to}.xlsx`);
    } catch (err) {
      console.error('Error downloading range excel:', err);
      alert('Excel பதிவிறக்குவதில் பிழை ஏற்பட்டது: ' + err.message);
    } finally {
      setLoadingRecords(false);
    }
  };

  const downloadRangeAsPdf = async () => {
    try {
      setPdfDownloading(true);
      // Attempt 1: Backend PDF endpoint
      try {
        const res = await fetch(`${API_BASE_URL}/api/patients/pdf-by-range?from=${selectedIpRange.from}&to=${selectedIpRange.to}`);
        if (res.ok) {
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `Patient_Records_${selectedIpRange.from}_to_${selectedIpRange.to}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          return;
        }
      } catch (err) {
        console.warn('Backend PDF endpoint unavailable, generating client-side:', err);
      }

      // Attempt 2: Client-side PDF generation using jsPDF + autoTable (Immediate & exact)
      const effectiveQuery = getRangePrefix(selectedIpRange);
      const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=1000&query=${encodeURIComponent(effectiveQuery)}`);
      if (!res.ok) throw new Error('Failed to fetch patient data for PDF');
      const data = await res.json();
      let list = data.content || [];

      // Filter to exact range boundaries and sort ascending by Patient ID
      list = list.filter(p => {
        const parsed = parsePatientId(p.patientId);
        return parsed.seq >= selectedIpRange.from && parsed.seq <= selectedIpRange.to;
      }).sort((a, b) => {
        const seqA = parsePatientId(a.patientId).seq;
        const seqB = parsePatientId(b.patientId).seq;
        return seqA - seqB;
      });

      const doc = new jsPDF('p', 'mm', 'a4');

      // Title & Headers
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(15, 59, 140);
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 14, { align: 'center' });

      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      doc.text('PATIENT RECORDS – IP RANGE REPORT', 105, 20, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text(`IP Number Range: ${selectedIpRange.from} – ${selectedIpRange.to}   |   Total Patients: ${list.length}`, 105, 26, { align: 'center' });

      // Exactly 6 columns
      const headers = [['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'Admission Date']];
      const rows = list.map(p => {
        let dateStr = p.admissionDate || '-';
        if (dateStr && dateStr.includes('-')) {
          const parts = dateStr.split('-');
          if (parts.length === 3) dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        return [
          p.patientId || '-',
          p.patientName || '-',
          p.age != null ? String(p.age) : '-',
          p.gender || '-',
          p.caseType || '-',
          dateStr
        ];
      });

      autoTable(doc, {
        head: headers,
        body: rows,
        startY: 30,
        theme: 'striped',
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          fontSize: 8,
          cellPadding: 3
        },
        bodyStyles: {
          fontSize: 7.5,
          cellPadding: 2.5
        },
        columnStyles: {
          0: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
          1: { halign: 'left' },
          2: { halign: 'center', cellWidth: 15 },
          3: { halign: 'center', cellWidth: 20 },
          4: { halign: 'center', cellWidth: 22 },
          5: { halign: 'center', cellWidth: 28 }
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        margin: { left: 10, right: 10 }
      });

      doc.save(`Patient_Records_${selectedIpRange.from}_to_${selectedIpRange.to}.pdf`);
    } catch (err) {
      console.error('Error downloading range PDF:', err);
      alert('PDF பதிவிறக்குவதில் பிழை ஏற்பட்டது: ' + err.message);
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleNavBack = () => {
    setPatientsPage(prev => Math.max(0, prev - 1));
  };
  const handleNavForward = () => {
    setPatientsPage(prev => Math.min(patientsTotalPages - 1, prev + 1));
  };
  const handleNavUp = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const handleNavDown = () => {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };
  const handleGoToPage = (e) => {
    if (e) e.preventDefault();
    const target = parseInt(rangeGoToPage, 10);
    if (!isNaN(target) && target >= 1 && target <= patientsTotalPages) {
      setPatientsPage(target - 1);
    } else {
      alert(`செல்லுபடியாகும் பக்க எண்ணை உள்ளிடவும் (1 - ${patientsTotalPages})`);
    }
  };

  const renderPaginationPills = () => {
    if (patientsTotalPages <= 1) return null;
    const current = patientsPage;
    const total = patientsTotalPages;
    const pages = [];

    if (total <= 7) {
      for (let i = 0; i < total; i++) pages.push(i);
    } else {
      pages.push(0);
      if (current > 3) pages.push('...');
      const start = Math.max(1, current - 1);
      const end = Math.min(total - 2, current + 1);
      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }
      if (current < total - 4) pages.push('...');
      if (!pages.includes(total - 1)) pages.push(total - 1);
    }

    return (
      <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
        {pages.map((p, idx) => {
          if (p === '...') {
            return <span key={`dots-${idx}`} style={{ padding: '0.2rem 0.4rem', color: '#64748b' }}>...</span>;
          }
          const isAct = p === current;
          return (
            <button
              key={`page-${p}`}
              type="button"
              onClick={() => setPatientsPage(p)}
              style={{
                minWidth: '32px',
                height: '32px',
                borderRadius: '6px',
                border: isAct ? 'none' : '1px solid #cbd5e1',
                backgroundColor: isAct ? '#2563eb' : '#ffffff',
                color: isAct ? '#ffffff' : '#334155',
                fontWeight: isAct ? 'bold' : '600',
                cursor: 'pointer',
                fontSize: '0.85rem'
              }}
            >
              {p + 1}
            </button>
          );
        })}
      </div>
    );
  };



  const downloadDestinationAsExcel = () => {
    if (filteredDestinationRecords.length === 0) return;

    // Define the headers dynamically matching the UI table columns perfectly
    const headers = [
      `patient_${selectedDestinationTable}_id`, 'Patient ID', 'Patient Name', 'Relation Name', 'Admission Date', 'Discharge Date', 'Income', 'Village Name',
      "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth',
      'Birth Weight (Kg)', 'Length (cm)', 'Head Circumference (cm)', 'Delivery Type', 'Place of Birth'
    ];

    const rows = filteredDestinationRecords.map(p => [
      p.destinationTableId || '',
      p.customPatientId || '',
      p.patientName || '',
      p.motherName || '',
      p.admissionDate || '',
      p.dischargeDate || '',
      p.income || '',
      p.address || '',
      p.motherIpNo || '',
      p.isNewborn ? (p.gender || '') : '',
      p.dateOfBirth || '',
      p.timeOfBirth || '',
      p.birthWeight || '',
      p.babyLength || '',
      p.headCircumference || '',
      p.deliveryType || '',
      p.placeOfBirth || ''
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, selectedDestinationTable || "Records");
    const dateStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
    XLSX.writeFile(workbook, `${selectedDestinationTable}_${dateStr}.xlsx`);
  };

  const handleUploadCaseFile = async (patientId, file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/id/${patientId}/upload-case-file`, {
        method: 'POST',
        body: formData,
      });
      if (response.ok) {
        fetchPatients(); // Reload data to show View button
      } else {
        console.error('Failed to upload case file.');
      }
    } catch (err) {
      console.error('Error uploading file.', err);
    }
  };

  const handleViewCaseFile = (patientId) => {
    window.open(`${API_BASE_URL}/api/patients/id/${patientId}/case-file`, '_blank');
  };

  const handleDeleteCaseFile = async (patientId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/id/${patientId}/case-file`, {
        method: 'DELETE',
      });
      if (response.ok) {
        fetchPatients(); // Reload data to show Upload button
      } else {
        console.error('Failed to delete case file.');
      }
    } catch (err) {
      console.error('Error deleting file.', err);
    }
  };

  const downloadActiveAsExcel = () => {
    try {
      const activeData = (sortedFilteredActivePatients && sortedFilteredActivePatients.length > 0)
        ? sortedFilteredActivePatients
        : (typeof getActiveReportFilteredData === 'function' ? getActiveReportFilteredData() : []);

      if (!activeData || activeData.length === 0) {
        alert('No active patient records available to download for the selected period/filter.');
        return;
      }

      // Define the headers
      const headers = [
        'Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No',
        'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time',
        'Occupation', 'Income', 'Relation Name', 'Address',
        "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth',
        'Birth Weight (Kg)', 'Length (cm)', 'Head Circumference (cm)', 'Delivery Type', 'Place of Birth'
      ];

      // Map the filtered patients to rows
      const rows = activeData.map(p => [
        p.patientId || '',
        p.patientName || '',
        p.age || '',
        p.gender || '',
        p.caseType || '',
        p.arNo || '',
        p.aadharNo || '',
        p.mobileNo || '',
        p.wardName || '',
        formatDateDDMMYYYY(p.admissionDate) || p.admissionDate || '',
        formatTime12Hour(p.admissionTime),
        p.occupation || '',
        p.income || '',
        p.motherName || '',
        p.address || '',
        p.motherIpNo || '',
        p.isNewborn ? (p.gender || '') : '',
        formatDateDDMMYYYY(p.dateOfBirth) || p.dateOfBirth || '',
        p.timeOfBirth || '',
        p.birthWeight || '',
        p.babyLength || '',
        p.headCircumference || '',
        p.deliveryType || '',
        p.placeOfBirth || ''
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Active Patients");
      const dateStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Active_Patients_${dateStr}.xlsx`);
    } catch (err) {
      console.error('Error downloading Excel:', err);
      alert('Failed to download Excel file: ' + err.message);
    }
  };

  const downloadDischargeAsExcel = () => {
    if (sortedFilteredDischargeRecords.length === 0) return;

    // Define the headers for discharge records
    const headers = [
      'Discharge Number', 'Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No',
      'Aadhar No', 'Mobile', 'Admission Ward', 'Admission Date', 'Admission Time',
      'Discharge Ward', 'Discharge Date', 'Discharge Time', 'Discharge Type',
      'Occupation', 'Income', 'Relation Name', 'Address', 'Summary',
      "Mother's Admission IP No", 'Baby Gender', 'Date of Birth', 'Time of Birth',
      'Birth Weight (Kg)', 'Length (cm)', 'Head Circumference (cm)', 'Delivery Type', 'Place of Birth'
    ];

    // Map the filtered discharge records to rows
    const rows = sortedFilteredDischargeRecords.map(p => [
      p.dischargeNumber || 'N/A',
      p.customPatientId || p.patientId || '',
      p.patientName || '',
      p.age || '',
      p.gender || '',
      p.caseType || '',
      p.arNo || '',
      p.aadharNo || '',
      p.mobileNo || '',
      p.admissionWard || '',
      p.admissionDate || '',
      formatTime12Hour(p.admissionTime),
      p.dischargeWard || '',
      p.dischargeDate || '',
      formatTime12Hour(p.dischargeTime),
      p.dischargeType || '',
      p.occupation || '',
      p.income || '',
      p.motherName || '',
      p.address || '',
      p.summary || '',
      p.motherIpNo || '',
      p.isNewborn ? (p.gender || '') : '',
      p.dateOfBirth || '',
      p.timeOfBirth || '',
      p.birthWeight || '',
      p.babyLength || '',
      p.headCircumference || '',
      p.deliveryType || '',
      p.placeOfBirth || ''
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Discharge Records");
    const dateStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Discharge_Records_${dateStr}.xlsx`);
  };

  const [formData, setFormData] = useState({
    patientPrefix: '',
    patientName: '',
    opNo: '',
    age: '',
    relationPrefix: '',
    relativeName: '',
    patientId: '',
    admissionDate: getCurrentDate(),
    admissionTime: getCurrentTime(),
    wardName: '',
    mobileNo: '',
    aadharNo: '',
    occupation: 'COOLI',
    occupationCategory: '',
    occupationType: '',
    occupationManual: '',
    income: '',
    street: '',
    village: '',
    taluk: 'Virudhachalam',
    district: 'Cuddalore',
    state: 'Tamil Nadu',
    addressManual: '',
    caseType: '',
    arNo: '',
    gender: ''
  });

  // Focus refs for sequential navigation
  const fieldRefs = {
    patientPrefix: useRef(null),
    patientName: useRef(null),
    opNo: useRef(null),
    age: useRef(null),
    motherIpNo: useRef(null),
    gender: useRef(null),
    relationPrefix: useRef(null),
    relativeName: useRef(null),
    income: useRef(null),
    aadharNo: useRef(null),
    mobileNo: useRef(null),
    caseType: useRef(null),
    arNo: useRef(null),
    wardName: useRef(null),
    state: useRef(null),
    district: useRef(null),
    taluk: useRef(null),
    village: useRef(null),
    street: useRef(null),
    submit: useRef(null)
  };

  const focusSequence = [
    'patientName',
    'age',
    'gender',
    'relationPrefix',
    'relativeName',
    'income',
    'aadharNo',
    'mobileNo',
    'caseType',
    'arNo',
    'opNo',
    'wardName',
    'state',
    'district',
    'taluk',
    'village',
    'street',
    'submit'
  ];

  const [motherIpNo, setMotherIpNo] = useState('');
  const [motherIpError, setMotherIpError] = useState('');
  const [isSearchingMother, setIsSearchingMother] = useState(false);

  // Newborn states
  const [isNewborn, setIsNewborn] = useState(false);
  const [babyGender, setBabyGender] = useState('');
  const [confirmGender, setConfirmGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [timeOfBirth, setTimeOfBirth] = useState('');
  const [birthWeight, setBirthWeight] = useState('');
  const [babyLength, setBabyLength] = useState('');
  const [headCircumference, setHeadCircumference] = useState('');
  const [deliveryType, setDeliveryType] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');

  const handleNewbornToggle = (checked) => {
    setIsNewborn(checked);
    if (checked) {
      setFormData(prev => ({
        ...prev,
        age: '0',
        patientPrefix: 'B/o',
        occupation: 'COOLI'
      }));
    } else {
      setBabyGender('');
      setConfirmGender('');
      setDateOfBirth('');
      setTimeOfBirth('');
      setBirthWeight('');
      setBabyLength('');
      setHeadCircumference('');
      setDeliveryType('');
      setPlaceOfBirth('');
      setMotherIpNo('');
      setFormData(prev => ({
        ...prev,
        age: '',
        patientPrefix: '',
        patientName: '',
        relationPrefix: '',
        relativeName: '',
        street: '',
        village: '',
        taluk: 'Virudhachalam',
        district: 'Cuddalore',
        state: 'Tamil Nadu',
        gender: '',
        occupation: 'COOLI',
        mobileNo: '',
        income: '',
        aadharNo: '',
        caseType: '',
        arNo: '',
        opNo: '',
        wardName: ''
      }));
    }
  };

  const handleMotherLookup = async (ipNo) => {
    if (!ipNo || !ipNo.trim()) return;
    setIsSearchingMother(true);
    setMotherIpError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${ipNo.trim()}`);
      if (response.ok) {
        const data = await response.json();
        
        // Parse address parts if mother's address contains commas
        const addressParts = (data.address || '').split(',').map(part => part.trim());
        const streetVal = addressParts[0] || '';
        const villageVal = addressParts[1] || '';
        const talukVal = addressParts[2] || 'Virudhachalam';
        const districtVal = addressParts[3] || 'Cuddalore';
        const stateVal = addressParts[4] || 'Tamil Nadu';

        setFormData(prev => ({
          ...prev,
          patientPrefix: 'B/o',
          patientName: 'Baby of ' + (data.patientName || ''),
          relationPrefix: 'M/o',
          relativeName: data.patientName || '',
          street: streetVal,
          village: villageVal,
          taluk: talukVal,
          district: districtVal,
          state: stateVal,
          gender: isNewborn ? prev.gender : (data.gender || ''),
          occupation: isNewborn ? 'COOLI' : (data.occupation || 'COOLI'),
          mobileNo: data.mobileNo || '',
          age: isNewborn ? '0' : prev.age,
          income: isNewborn ? (data.income || '') : prev.income,
          aadharNo: isNewborn ? (data.aadharNo || '') : prev.aadharNo,
          caseType: isNewborn ? (data.caseType || '') : prev.caseType,
          arNo: isNewborn ? (data.arNo || '') : prev.arNo,
          opNo: isNewborn ? (data.opNo || '') : prev.opNo,
          wardName: isNewborn ? (data.wardName || '') : prev.wardName
        }));
        setTimeout(() => {
          if (isNewborn) {
            const el = document.getElementById('babyGender');
            if (el) el.focus();
          }
        }, 150);
      } else {
        setMotherIpError("Mother's IP No not found.");
      }
    } catch (err) {
      console.error("Error looking up mother IP:", err);
      setMotherIpError("Error connecting to server.");
    } finally {
      setIsSearchingMother(false);
    }
  };

  const handleIpEditLockClick = () => {
    if (!isOldIpUnlocked || !patientIdEditAllowed) {
      setOfficerAuthPromptMessage('🔒 Access Denied / Authorisation Required: Higher Official authorisation is required to edit IP NO (AUTO-GENERATED).');
      setOfficerEmail('');
      setOfficerPassword('');
      setOfficerOtp('');
      setOfficerAuthStep(1);
      setOfficerAuthError('');
      setOfficerAuthSuccessMsg('');
      setShowOfficerAuthModal(true);
    } else {
      setManualPatientId(true);
    }
  };

  const handleToggleIpLock = () => {
    if ((isOldIpUnlocked || patientIdEditAllowed) && manualPatientId) {
      if (window.confirm("Do you want to lock the IP Number edit feature?")) {
        setManualPatientId(false);
      }
    } else if (isOldIpUnlocked || patientIdEditAllowed) {
      setManualPatientId(true);
    } else {
      handleIpEditLockClick();
    }
  };

  const handleIpEditToggle = (e) => {
    const checked = e.target.checked;
    if (checked) {
      if (isOldIpUnlocked || patientIdEditAllowed) {
        setManualPatientId(true);
      } else {
        handleIpEditLockClick();
      }
    } else {
      setManualPatientId(false);
    }
  };

  const handleOfficerAuthStep1 = async (e) => {
    if (e) e.preventDefault();
    setOfficerAuthError('');
    setOfficerAuthSuccessMsg('');
    setIsVerifyingOfficer(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/official/login-step1`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: officerEmail.trim(), password: officerPassword })
      });
      const data = await response.json();
      if (data.success) {
        setOfficerAuthStep(2);
        setOfficerOtp('');
        setOfficerAuthSuccessMsg(data.message || `Credentials valid. 4-digit OTP sent to ${officerEmail.trim()}.`);
      } else {
        setOfficerAuthError(data.message || 'Invalid credentials or not a Higher Officer');
      }
    } catch (err) {
      setOfficerAuthError('Error communicating with authentication server.');
    } finally {
      setIsVerifyingOfficer(false);
    }
  };

  const handleOfficerAuthStep2 = async (e) => {
    if (e) e.preventDefault();
    setOfficerAuthError('');
    const cleanOtp = officerOtp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 4 && cleanOtp.length !== 6) {
      setOfficerAuthError('Please enter the OTP sent to your email (ஓ.டி.பி-ஐ உள்ளிடவும்).');
      return;
    }
    setIsVerifyingOfficer(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/official/login-step2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: officerEmail.trim(), otp: cleanOtp })
      });
      const data = await response.json();
      if (data.success) {
        setPatientIdEditAllowed(true);
        setManualPatientId(true);
        setIsOldIpUnlocked(true);
        sessionStorage.setItem('isOfficerAuthorized', 'true');
        setShowOfficerAuthModal(false);
        setOfficerAuthPromptMessage('');
        setOfficerAuthStep(1);
        setOfficerOtp('');
        setOfficerAuthSuccessMsg('');
        alert('✅ Higher Official Authorization Successful! (உயர் அதிகாரி அனுமதி வெற்றிகரமாக பெறப்பட்டது)');
      } else {
        setOfficerAuthError(data.message || 'Invalid or expired 4-digit OTP. Please try again.');
      }
    } catch (err) {
      setOfficerAuthError('Error communicating with authentication server.');
    } finally {
      setIsVerifyingOfficer(false);
    }
  };

  const handleResendOfficerOtp = async () => {
    setOfficerAuthError('');
    setOfficerAuthSuccessMsg('');
    setIsVerifyingOfficer(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/official/login-step1`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: officerEmail.trim(), password: officerPassword })
      });
      const data = await response.json();
      if (data.success) {
        setOfficerAuthSuccessMsg(`A new 4-digit OTP has been sent to ${officerEmail.trim()}.`);
      } else {
        setOfficerAuthError(data.message || 'Failed to resend OTP.');
      }
    } catch (err) {
      setOfficerAuthError('Error connecting to authentication server.');
    } finally {
      setIsVerifyingOfficer(false);
    }
  };

  const handleOfficerAuthSubmit = handleOfficerAuthStep1;


  const handleKeyDown = (e, currentField) => {
    if (e.key === 'Enter') {
      if (currentField !== 'submit') {
        e.preventDefault();
      } else {
        return;
      }

      let nextField = null;

      if (isNewborn) {
        const newbornSeq = [
          'patientName',
          'motherIpNo',
          'babyGender',
          'confirmGender',
          'dateOfBirth',
          'timeOfBirth',
          'birthWeight',
          'babyLength',
          'headCircumference',
          'deliveryType',
          'placeOfBirth',
          'submit'
        ];
        const idx = newbornSeq.indexOf(currentField);
        if (idx !== -1 && idx < newbornSeq.length - 1) {
          const nextName = newbornSeq[idx + 1];
          if (nextName === 'submit') {
            if (fieldRefs.submit.current) fieldRefs.submit.current.focus();
          } else {
            const el = document.getElementById(nextName) || fieldRefs[nextName]?.current;
            if (el) el.focus();
          }
        }
        return;
      }

      if (currentField === 'gender') {
        const ageVal = parseInt(formData.age, 10);
        if (ageVal === 0) {
          nextField = 'motherIpNo';
        } else {
          nextField = 'relationPrefix';
        }
      } else if (currentField === 'motherIpNo') {
        nextField = 'relationPrefix';
      } else {
        const currentIndex = focusSequence.indexOf(currentField);
        if (currentIndex !== -1 && currentIndex < focusSequence.length - 1) {
          nextField = focusSequence[currentIndex + 1];
        }
      }

      if (nextField) {
        if (nextField === 'arNo' && formData.caseType !== 'MLC') {
          nextField = 'opNo';
        }

        const ref = fieldRefs[nextField];
        if (ref && ref.current) {
          ref.current.focus();
        }
      }
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState('FORM'); // 'FORM', 'SUCCESS', 'PRINT'
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [activeTab, setActiveTab] = useState(defaultInitialTab); // 'ADMISSION', 'RECORDS'
  useEffect(() => {
    if (initialTab && activeTab !== initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [isDestinationDropdownOpen, setIsDestinationDropdownOpen] = useState(false);
  const [isReportDropdownOpen, setIsReportDropdownOpen] = useState(false);
  const [destinationRecords, setDestinationRecords] = useState([]);
  const [loadingDestination, setLoadingDestination] = useState(false);
  const [destinationPage, setDestinationPage] = useState(0);
  const [destinationTotalPages, setDestinationTotalPages] = useState(1);
  const [destinationQuery, setDestinationQuery] = useState('');
  const [selectedDestinationTable, setSelectedDestinationTable] = useState('');
  const [submittedData, setSubmittedData] = useState(null);
  const [error, setError] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [manualPatientId, setManualPatientId] = useState(false);

  // Re-Admission State Variables
  const [oldIpInput, setOldIpInput] = useState('');
  const [isReadmissionMode, setIsReadmissionMode] = useState(false);
  const [showReAdmitWizard, setShowReAdmitWizard] = useState(false);
  const [readmitMatches, setReadmitMatches] = useState([]);
  const [selectedMatchIndex, setSelectedMatchIndex] = useState(0);
  const [detailsVerified, setDetailsVerified] = useState(false);

  const [manualAdmissionDate, setManualAdmissionDate] = useState(false);
  const [manualOccupationEdit, setManualOccupationEdit] = useState(false);
  const [manualAddressEdit, setManualAddressEdit] = useState(false);
  const [enableAllFields, setEnableAllFields] = useState(true);
  const [predictedNextId, setPredictedNextId] = useState('Loading...');
  const [printSinglePage, setPrintSinglePage] = useState(false);
  const [printImmediately, setPrintImmediately] = useState(false);
  const [sequentialLock, setSequentialLock] = useState(false);

  useEffect(() => {
    if (activeTab === 'ADMISSION' && viewMode === 'FORM') {
      document.body.classList.add('admission-active');
    } else {
      document.body.classList.remove('admission-active');
    }
    return () => {
      document.body.classList.remove('admission-active');
    };
  }, [activeTab, viewMode]);
  
  // Discharge Register Print State
  const [showRegisterPrintModal, setShowRegisterPrintModal] = useState(false);

  // Missing IP States
  const [showMissingIpModal, setShowMissingIpModal] = useState(false);
  const [isMissingIpDropdownOpen, setIsMissingIpDropdownOpen] = useState(false);
  const [missingIpData, setMissingIpData] = useState(null);
  const [loadingMissingIp, setLoadingMissingIp] = useState(false);
  const [missingIpError, setMissingIpError] = useState('');
  const [missingIpFilterQuery, setMissingIpFilterQuery] = useState('');
  const [showMissingInRecordsTable, setShowMissingInRecordsTable] = useState(false);
  const missingIpDropdownRef = useRef(null);

  const computeMissingIpNumbersFromList = (patientsList = [], targetYear = 2026) => {
    const prefix = `${targetYear}-`;
    const MIN_VALID_IP = 17034;
    const existingMap = new Map();

    for (const p of patientsList) {
      if (p && p.patientId && String(p.patientId).startsWith(prefix)) {
        const match = String(p.patientId).match(/(\d+)/g);
        if (match && match.length >= 2) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num >= MIN_VALID_IP) {
            if (!existingMap.has(num)) {
              existingMap.set(num, {
                name: p.patientName ? String(p.patientName).trim() : '',
                date: p.admissionDate ? String(p.admissionDate).trim() : '',
                ward: p.wardName ? String(p.wardName).trim() : ''
              });
            }
          }
        }
      }
    }

    let highestIp = MIN_VALID_IP;
    for (const num of existingMap.keys()) {
      if (num > highestIp) highestIp = num;
    }

    const missingList = [];
    let slNo = 1;
    for (let candidate = MIN_VALID_IP; candidate <= highestIp; candidate++) {
      if (!existingMap.has(candidate)) {
        let prev = candidate - 1;
        while (prev >= MIN_VALID_IP && !existingMap.has(prev)) prev--;
        let next = candidate + 1;
        while (next <= highestIp && !existingMap.has(next)) next++;

        let prevText = '';
        let nextText = '';
        let approxDate = '';

        if (existingMap.has(prev)) {
          const m = existingMap.get(prev);
          prevText = `${prefix}${prev}${m.name ? ` (${m.name})` : ''}`;
          if (m.date) approxDate = m.date;
        }
        if (existingMap.has(next)) {
          const m = existingMap.get(next);
          nextText = `${prefix}${next}${m.name ? ` (${m.name})` : ''}`;
          if (!approxDate && m.date) approxDate = m.date;
        }

        let gapContext = 'தொடரின் தொடக்கத்தில்';
        if (prevText && nextText) {
          gapContext = `${prevText} மற்றும் ${nextText} ஆகிய எண்களுக்கு இடையில்`;
        } else if (prevText) {
          gapContext = `${prevText} எண்ணிற்குப் பிறகு`;
        }

        missingList.push({
          slNo: slNo++,
          missingIpNumber: candidate,
          formattedIpNumber: `${prefix}${candidate}`,
          status: 'MISSING',
          prevIp: `${prefix}${prev}`,
          nextIp: `${prefix}${next}`,
          approximateDate: approxDate,
          gapContext
        });
      }
    }

    return {
      validSeriesStart: MIN_VALID_IP,
      currentHighestIpNo: highestIp,
      currentHighestFormatted: `${prefix}${highestIp}`,
      totalMissingIpNumbers: missingList.length,
      missingList,
      year: targetYear
    };
  };

  const fetchMissingIpNumbers = async (year = 2026) => {
    setLoadingMissingIp(true);
    setMissingIpError('');
    try {
      let data = null;
      try {
        const res = await fetch(`${API_BASE_URL}/api/patients/missing-ip-numbers?year=${year}`);
        if (res.ok) {
          const json = await res.json();
          if (json && json.missingList && json.missingList.length > 0) {
            data = json;
          }
        }
      } catch (backendErr) {
        console.warn('Direct missing IP endpoint error, falling back to master scan:', backendErr);
      }

      if (!data || !data.missingList) {
        // Fallback: authoritatively scan master admissions
        const masterRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions`);
        if (masterRes.ok) {
          const masterList = await masterRes.json();
          data = computeMissingIpNumbersFromList(masterList, year);
        }
      }

      if (data) {
        setMissingIpData(data);
      } else {
        setMissingIpError('Failed to load missing IP numbers');
      }
    } catch (err) {
      console.error('Error fetching missing IP numbers:', err);
      setMissingIpError('Network error connecting to server');
    } finally {
      setLoadingMissingIp(false);
    }
  };

  useEffect(() => {
    fetchMissingIpNumbers();
  }, []);

  useEffect(() => {
    const handleClickOutsideMissingIp = (event) => {
      if (missingIpDropdownRef.current && !missingIpDropdownRef.current.contains(event.target)) {
        setIsMissingIpDropdownOpen(false);
      }
    };
    if (isMissingIpDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutsideMissingIp);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutsideMissingIp);
    };
  }, [isMissingIpDropdownOpen]);

  const handleToggleMissingIpDropdown = () => {
    if (!isMissingIpDropdownOpen && !missingIpData) {
      fetchMissingIpNumbers();
    }
    setIsMissingIpDropdownOpen(prev => !prev);
  };

  const handleOpenMissingIpModal = () => {
    setIsMissingIpDropdownOpen(false);
    setShowMissingIpModal(true);
    if (!missingIpData) {
      fetchMissingIpNumbers();
    }
  };

  // Global Print Prompt State
  const [showPrintPrompt, setShowPrintPrompt] = useState(false);
  const [printPatientNumber, setPrintPatientNumber] = useState('');
  const [printPatientId, setPrintPatientId] = useState('');
  const [printError, setPrintError] = useState('');
  const [isFetchingPrint, setIsFetchingPrint] = useState(false);

  // Dedicated Discharge Filter States
  const [dischargeFilterDateFrom, setDischargeFilterDateFrom] = useState('');
  const [dischargeFilterDateTo, setDischargeFilterDateTo] = useState('');
  const [dischargeFilterNo, setDischargeFilterNo] = useState('');
  const [dischargeFilterPatientId, setDischargeFilterPatientId] = useState('');
  const [dischargeFilterName, setDischargeFilterName] = useState('');

  // Active Patients Report States
  const [activeReportWard, setActiveReportWard] = useState('');
  const [activeReportDateFrom, setActiveReportDateFrom] = useState('');
  const [activeReportDateTo, setActiveReportDateTo] = useState('');

  const [appliedDischargeFilters, setAppliedDischargeFilters] = useState({
    dateFrom: '',
    dateTo: '',
    dischargeNo: '',
    patientId: '',
    name: ''
  });

  const handleApplyDischargeFilters = () => {
    const newFilters = {
      dateFrom: dischargeFilterDateFrom,
      dateTo: dischargeFilterDateTo,
      dischargeNo: dischargeFilterNo,
      patientId: dischargeFilterPatientId,
      name: dischargeFilterName
    };
    setAppliedDischargeFilters(newFilters);
    startDischargeBatchLoading(newFilters);
  };

  const handleResetDischargeFilters = () => {
    setDischargeFilterDateFrom('');
    setDischargeFilterDateTo('');
    setDischargeFilterNo('');
    setDischargeFilterPatientId('');
    setDischargeFilterName('');
    const emptyFilters = {
      dateFrom: '',
      dateTo: '',
      dischargeNo: '',
      patientId: '',
      name: ''
    };
    setAppliedDischargeFilters(emptyFilters);
    startDischargeBatchLoading(emptyFilters);
  };

  const formatDateDDMMYYYY = (dateStr) => {
    if (!dateStr) return '';
    const datePart = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr.split(' ')[0];
    const parts = datePart.split('-');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return dateStr;
  };

  const getFormattedGeneratedOn = () => {
    const now = new Date(Date.now() + globalServerTimeOffsetMs);
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 becomes 12
    const hoursStr = String(hours).padStart(2, '0');
    
    return `${day}-${month}-${year} ${hoursStr}:${minutes} ${ampm}`;
  };

  const getFilteredRegisterRecords = () => {
    return filteredDischargeRecords;
  };

  const getDischargeDateRange = () => {
    return {
      from: appliedDischargeFilters.dateFrom || '',
      to: appliedDischargeFilters.dateTo || ''
    };
  };

  // Patient Records State
  const [patients, setPatients] = useState([]);

  // 1000 IP Range System Helpers & States
  const getIpRanges = (highestSeq = 28000) => {
    const ranges = [{ from: 17036, to: 18000, label: '17036 - 18000' }];
    let start = 18001;
    const maxLimit = Math.max(28000, highestSeq);
    while (start <= maxLimit) {
      let end = start + 999;
      ranges.push({
        from: start,
        to: end,
        label: `${start} - ${end}`
      });
      start += 1000;
    }
    return ranges;
  };

  const [availableIpRanges, setAvailableIpRanges] = useState(() => getIpRanges(28000));
  const [selectedIpRange, setSelectedIpRange] = useState(() => {
    const ranges = getIpRanges(28000);
    return ranges[ranges.length - 1]; // Default to latest range 27001 - 28000
  });
  const [totalRangeRecords, setTotalRangeRecords] = useState(0);
  const [rangeGoToPage, setRangeGoToPage] = useState('1');
  // Range selection states for Active, Temporary Active, and Discharge Records
  const [selectedActiveIpRange, setSelectedActiveIpRange] = useState(() => ({
    from: 0,
    to: 999999,
    label: 'All Ranges (அனைத்து Ranges)'
  }));
  const [selectedTemporaryIpRange, setSelectedTemporaryIpRange] = useState(() => {
    const ranges = getIpRanges(28000);
    return ranges[ranges.length - 1]; // Default 27001 - 28000
  });
  const [selectedDischargeIpRange, setSelectedDischargeIpRange] = useState(() => {
    const ranges = getIpRanges(28000);
    return ranges[ranges.length - 1]; // Default 27001 - 28000
  });
  const [activeRangeGoToPage, setActiveRangeGoToPage] = useState('1');
  const [tempRangeGoToPage, setTempRangeGoToPage] = useState('1');
  const [dischargeRangeGoToPage, setDischargeRangeGoToPage] = useState('1');

  // Temporary Active Patients module states
  const [temporaryActivePatientsSort, setTemporaryActivePatientsSort] = useState({ column: 'Patient ID', direction: 'desc' });
  const [temporaryActivePatientsPage, setTemporaryActivePatientsPage] = useState(0);
  const [temporaryActiveReportWard, setTemporaryActiveReportWard] = useState('');
  const [temporaryActiveReportDateFrom, setTemporaryActiveReportDateFrom] = useState('');
  const [temporaryActiveReportDateTo, setTemporaryActiveReportDateTo] = useState('');
  const [temporaryActiveQuery, setTemporaryActiveQuery] = useState('');

  // Dynamically promoted active IDs (user moved from Temporary to Active)
  const [promotedActiveIds, setPromotedActiveIds] = useState(() => {
    try {
      const saved = localStorage.getItem('gh_promoted_active_ids');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch(e) {
      return new Set();
    }
  });

  const handlePromoteToActive = (patientId) => {
    if (!patientId) return;
    setPromotedActiveIds(prev => {
      const next = new Set(prev);
      next.add(patientId);
      try { localStorage.setItem('gh_promoted_active_ids', JSON.stringify([...next])); } catch(e) {}
      return next;
    });
    alert(`Patient ${patientId} successfully moved to Active Patients table!`);
  };

  const handleDemoteToTemporary = (patientId) => {
    if (!patientId) return;
    setPromotedActiveIds(prev => {
      const next = new Set(prev);
      next.delete(patientId);
      try { localStorage.setItem('gh_promoted_active_ids', JSON.stringify([...next])); } catch(e) {}
      return next;
    });
    alert(`Patient ${patientId} moved to Temporary Active Patients table!`);
  };

  const handleSortTemporaryActivePatients = (column) => {
    setTemporaryActivePatientsSort(prev => {
      if (prev.column === column) {
        return { column, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { column, direction: 'asc' };
    });
  };
  const [pdfDownloading, setPdfDownloading] = useState(false);
  // Full Details Expandable Row State (Patient Records, Active Patients, Temporary Active Patients)
  const [expandedPatientIds, setExpandedPatientIds] = useState(new Set());
  const [selectedPatientForFullDetails, setSelectedPatientForFullDetails] = useState(null);
  const [isFullDetailsModalOpen, setIsFullDetailsModalOpen] = useState(false);
  const [loadingFullDetails, setLoadingFullDetails] = useState(false);

  const openPatientFullDetailsModal = async (patient) => {
    if (!patient) return;
    setSelectedPatientForFullDetails(patient);
    setIsFullDetailsModalOpen(true);
    setLoadingFullDetails(true);
    const pId = String(patient.patientId || patient.customPatientId || patient.id || '').trim();
    try {
      const [resMaster, resDischarge] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${encodeURIComponent(pId)}`),
        fetch(`${API_BASE_URL}/api/patients/discharge-entry/${encodeURIComponent(pId)}`)
      ]);
      let merged = { ...patient };
      if (resMaster.status === 'fulfilled' && resMaster.value && resMaster.value.ok) {
        try {
          const masterData = await resMaster.value.json();
          if (masterData) merged = { ...masterData, ...merged };
        } catch(e){}
      }
      if (resDischarge.status === 'fulfilled' && resDischarge.value && resDischarge.value.ok) {
        try {
          const dischargeData = await resDischarge.value.json();
          if (dischargeData) {
            merged = {
              ...merged,
              dischargeDate: dischargeData.dischargeDate || merged.dischargeDate,
              dischargeTime: dischargeData.dischargeTime || merged.dischargeTime,
              dischargeNumber: dischargeData.dischargeNumber || merged.dischargeNumber,
              dischargeStatus: dischargeData.dischargeStatus || dischargeData.conditionAtDischarge || merged.dischargeStatus,
              dischargeType: dischargeData.dischargeType || merged.dischargeType,
              finalDiagnosis: dischargeData.finalDiagnosis || dischargeData.diagnosis || merged.finalDiagnosis,
              advice: dischargeData.advice || dischargeData.treatmentSummary || merged.advice
            };
          }
        } catch(e){}
      }
      setSelectedPatientForFullDetails(merged);
    } catch(err) {
      console.error('Error fetching full details for modal:', err);
    } finally {
      setLoadingFullDetails(false);
    }
  };
  const togglePatientFullDetails = (patientId) => {
    if (!patientId) return;
    const strId = String(patientId).trim();
    setExpandedPatientIds(prev => {
      const next = new Set(prev);
      if (next.has(strId)) {
        next.delete(strId);
      } else {
        next.add(strId);
      }
      return next;
    });
  };

  // Full Details Expandable Row Component for Patient Records, Active Patients & Temporary Active Patients
  const renderPatientFullDetailsRow = (patient, colSpan = 8) => {
    if (!patient) return null;
    const pId = String(patient.patientId || patient.customPatientId || patient.id || '').trim();
    if (!expandedPatientIds.has(pId)) return null;

    const fields = [
      { label: 'AR No', value: patient.arNo || '—' },
      { label: 'Aadhar No', value: patient.aadharNo || '—' },
      { label: 'Mobile', value: patient.mobileNo || patient.mobile || '—' },
      { label: 'Ward', value: patient.wardName || patient.ward || patient.admissionWard || '—' },
      { label: 'Admission Time', value: formatTime12Hour(patient.admissionTime) || '—' },
      { label: 'Discharge Number', value: patient.dischargeNumber || patient.dischargeNo || '—' },
      { label: 'Discharge Date', value: formatDateDDMMYYYY(patient.dischargeDate) || patient.dischargeDate || '—' },
      { label: 'Discharge Time', value: formatTime12Hour(patient.dischargeTime) || '—' },
      { label: 'Occupation', value: patient.occupation || '—' },
      { label: 'Income', value: patient.income ? `₹${patient.income}` : '—' },
      { label: 'Address', value: patient.address || '—' },
      { label: 'Status', value: patient.status || (isTrueActivePatient(patient) ? 'ACTIVE' : 'TEMPORARY ACTIVE') },
      { label: "Mother's Admission IP No", value: patient.motherIpNo || patient.motherAdmissionIpNo || '—' },
      { label: 'Baby Gender', value: patient.babyGender || (patient.isNewborn ? patient.gender : '—') },
      { label: 'Date of Birth', value: patient.dateOfBirth ? formatDateDDMMYYYY(patient.dateOfBirth) : '—' },
      { label: 'Time of Birth', value: patient.timeOfBirth ? formatTime12Hour(patient.timeOfBirth) : '—' },
      { label: 'Birth Weight (Kg)', value: patient.birthWeight ? `${patient.birthWeight} Kg` : '—' },
      { label: 'Length (cm)', value: patient.babyLength || patient.length ? `${patient.babyLength || patient.length} cm` : '—' },
      { label: 'Head Circumference (cm)', value: patient.headCircumference ? `${patient.headCircumference} cm` : '—' },
      { label: 'Delivery Type', value: patient.deliveryType || '—' },
      { label: 'Place of Birth', value: patient.placeOfBirth || '—' }
    ];

    return (
      <tr key={`full-details-${pId}`} style={{ backgroundColor: '#f0fdf4', borderBottom: '2px solid #86efac' }}>
        <td colSpan={colSpan} style={{ padding: '0.65rem 0.85rem' }}>
          <div style={{
            backgroundColor: '#ffffff',
            border: '2px solid #22c55e',
            borderRadius: '6px',
            boxShadow: '0 2px 8px rgba(34, 197, 94, 0.15)',
            overflow: 'hidden'
          }}>
            <div style={{
              backgroundColor: '#dcfce7',
              padding: '0.4rem 0.75rem',
              borderBottom: '1.5px solid #86efac',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span style={{ fontWeight: '800', color: '#166534', fontSize: '0.85rem' }}>
                📋 முழு விவரம் (Full Details) — IP: <strong style={{ color: '#14532d', textDecoration: 'underline' }}>{patient.patientId || patient.customPatientId}</strong> | {patient.patientName} | {patient.age} Yrs / {patient.gender}
              </span>
              <button
                type="button"
                onClick={() => togglePatientFullDetails(pId)}
                style={{
                  background: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '0.2rem 0.55rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  fontSize: '0.75rem'
                }}
              >
                ✕ Close
              </button>
            </div>

            {/* Excel-like Bar Graph Table Row matching User's exact Diagram */}
            <div style={{ overflowX: 'auto', padding: '0.4rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left', whiteSpace: 'nowrap' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1.5px solid #cbd5e1' }}>
                    {fields.map((f, idx) => (
                      <th key={idx} style={{ padding: '0.45rem 0.65rem', borderRight: '1px solid #e2e8f0', color: '#334155', fontWeight: '800', fontSize: '0.78rem', backgroundColor: '#f1f5f9' }}>
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ backgroundColor: '#ffffff' }}>
                    {fields.map((f, idx) => (
                      <td key={idx} style={{ padding: '0.5rem 0.65rem', borderRight: '1px solid #e2e8f0', color: '#0f172a', fontWeight: '600' }}>
                        {f.value}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </td>
      </tr>
    );
  };




  // Stats Modal States
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);
  const [statsModalTitle, setStatsModalTitle] = useState('');
  const [statsModalData, setStatsModalData] = useState([]);
  const [statsModalLoading, setStatsModalLoading] = useState(false);

  const openStatsModal = async (type, title, targetWardId = null) => {
    setStatsModalTitle(title);
    setIsStatsModalOpen(true);
    setStatsModalLoading(true);
    setStatsModalData([]);
    try {
      const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
      let url = '';
      let filterFn = (patients) => patients;

      if (type === 'TODAY_ADMISSIONS') {
        url = `${API_BASE_URL}/api/patients/master-admissions/paginated?page=0&size=2000`;
        filterFn = (patients) => {
          let list = patients.filter(p => p.admissionDate && p.admissionDate.startsWith(today));
          if (targetWardId) {
            list = list.filter(p => {
              const w = findLiveReportWard(p.wardName || p.admissionWard || p.ward);
              return w && w.id === targetWardId;
            });
          }
          return list;
        };
      } else if (type === 'TODAY_DISCHARGES') {
        url = `${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=2000`;
        filterFn = (patients) => {
          let list = patients.filter(p => p.dischargeDate && p.dischargeDate.startsWith(today));
          if (targetWardId) {
            list = list.filter(p => {
              const w = findLiveReportWard(p.dischargeWard || p.wardName || p.ward || p.admissionWard);
              return w && w.id === targetWardId;
            });
          }
          return list;
        };
      } else if (type === 'OCCUPIED_BEDS') {
        url = `${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000`;
        filterFn = (patients) => {
          let list = patients.filter(isPatientInActiveList);
          if (targetWardId) {
            list = list.filter(p => {
              const w = findLiveReportWard(p.wardName || p.admissionWard || p.ward);
              return w && w.id === targetWardId;
            });
          }
          return list;
        };
      } else if (type.startsWith('SHIFT_')) {
        url = `${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000`;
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

  const downloadStatsModalExcel = () => {
    if (!statsModalData || statsModalData.length === 0) {
      alert('No data available to export.');
      return;
    }
    const headers = ['Sl.No', 'IP No', 'Patient Name', 'Age', 'Gender', 'Ward', 'Date & Time', 'Case Type'];
    const rows = statsModalData.map((p, idx) => [
      statsModalData.length - idx,
      p.patientId || p.customPatientId || '',
      p.patientName || '',
      p.age || '',
      p.gender || '',
      p.wardName || p.admissionWard || p.dischargeWard || '',
      `${p.admissionDate || p.dischargeDate || ''} ${p.admissionTime || p.dischargeTime || ''}`.trim(),
      p.caseType || ''
    ]);
    const ws = XLSX.utils.aoa_to_sheet([[statsModalTitle], [`Report Date: ${new Date().toLocaleDateString('en-GB')}`], [], headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    const safeTitle = (statsModalTitle || 'Report').replace(/[^a-zA-Z0-9]/g, '_');
    XLSX.writeFile(wb, `${safeTitle}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const downloadStatsModalPDF = () => {
    if (!statsModalData || statsModalData.length === 0) {
      alert('No data available to export.');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 14, 15);
    doc.setFontSize(11);
    doc.text(`${statsModalTitle} (Total: ${statsModalData.length}) - Date: ${new Date().toLocaleDateString('en-GB')}`, 14, 22);

    const bodyData = statsModalData.map((p, idx) => [
      statsModalData.length - idx,
      p.patientId || p.customPatientId || '',
      p.patientName || '',
      `${p.age || ''} / ${p.gender || ''}`,
      p.wardName || p.admissionWard || p.dischargeWard || 'N/A',
      `${p.admissionDate || p.dischargeDate || ''} ${p.admissionTime || p.dischargeTime || ''}`.trim()
    ]);

    autoTable(doc, {
      startY: 27,
      head: [['Sl.No', 'IP No', 'Patient Name', 'Age / Sex', 'Ward', 'Date & Time']],
      body: bodyData,
      theme: 'grid',
      headStyles: { fillColor: [30, 58, 138] },
      styles: { fontSize: 8.5 }
    });

    const safeTitle = (statsModalTitle || 'Report').replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`${safeTitle}_${new Date().toISOString().split('T')[0]}.pdf`);
  };


  const [loadingRecords, setLoadingRecords] = useState(false);
  const [filters, setFilters] = useState([{ column: 'All Columns', value: '', addressType: 'All', subType: 'All', rangeStart: '', rangeEnd: '', searchMode: 'NORMAL' }]);
  const [patientsPage, setPatientsPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [patientsTotalPages, setPatientsTotalPages] = useState(1);
  const [patientsQuery, setPatientsQuery] = useState('');

  // Active Patients State (from patients table - currently admitted only)
  const [activePatients, setActivePatients] = useState([]);
  const [loadingActivePatients, setLoadingActivePatients] = useState(false);
  const [activePatientsPage, setActivePatientsPage] = useState(0);
  const [activePatientsTotalPages, setActivePatientsTotalPages] = useState(1);
  const [activePatientsQuery, setActivePatientsQuery] = useState('');
  const [dashboardStats, setDashboardStats] = useState({
    todaysAdmissions: 0,
    todaysDischarges: 0,
    occupiedBeds: 0,
    sanctionedBeds: 368
  });
  const [todaysDischargesList, setTodaysDischargesList] = useState([]);
  const [loadingTodaysDischarges, setLoadingTodaysDischarges] = useState(false);
  const [allDischargedIds, setAllDischargedIds] = useState(new Set());

  const fetchDischargedPatientIds = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/patients/discharged-ids`);
      if (res.ok) {
        const idList = await res.json();
        if (Array.isArray(idList)) {
          setAllDischargedIds(new Set(idList.map(id => String(id).trim().toUpperCase())));
        }
      }
    } catch (err) {
      console.error('Failed to fetch discharged IDs', err);
    }
  };

  const fetchTodaysDischarges = async () => {
    try {
      setLoadingTodaysDischarges(true);
      const localDateStr = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];
      const res = await fetch(`${API_BASE_URL}/api/patients/discharge-entries/paginated?page=0&size=2000`);
      if (res.ok) {
        const data = await res.json();
        const list = (data.content || []).filter(p => p.dischargeDate && p.dischargeDate.startsWith(localDateStr));
        setTodaysDischargesList(list);
      }
    } catch (err) {
      console.error('Failed to fetch today discharges', err);
    } finally {
      setLoadingTodaysDischarges(false);
    }
  };

  // Edit Patient State
  const [editingPatient, setEditingPatient] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [isPrintingRegister, setIsPrintingRegister] = useState(false);
  const [patientIdEditAllowed, setPatientIdEditAllowed] = useState(() => {
    return sessionStorage.getItem('isOfficerAuthorized') === 'true' || 
           localStorage.getItem('role') === 'OFFICIAL' || 
           localStorage.getItem('role') === 'SUPER_ADMIN';
  });
  
  // Higher Officer Authentication States
  const [showOfficerAuthModal, setShowOfficerAuthModal] = useState(false);
  const [officerEmail, setOfficerEmail] = useState('');
  const [officerPassword, setOfficerPassword] = useState('');
  const [officerOtp, setOfficerOtp] = useState('');
  const [officerAuthStep, setOfficerAuthStep] = useState(1); // 1: Email/Password, 2: OTP
  const [officerAuthError, setOfficerAuthError] = useState('');
  const [officerAuthSuccessMsg, setOfficerAuthSuccessMsg] = useState('');
  const [isVerifyingOfficer, setIsVerifyingOfficer] = useState(false);
  const [isOldIpUnlocked, setIsOldIpUnlocked] = useState(() => {
    return sessionStorage.getItem('isOfficerAuthorized') === 'true' || 
           localStorage.getItem('role') === 'OFFICIAL' || 
           localStorage.getItem('role') === 'SUPER_ADMIN';
  });
  const [oldIpValidationError, setOldIpValidationError] = useState('');
  const [officerAuthPromptMessage, setOfficerAuthPromptMessage] = useState('');

  const handleOldIpInputChange = (e) => {
    let raw = e.target.value;
    // Disallow everything except numbers 0-9 and hyphen (-)
    raw = raw.replace(/[^0-9-]/g, '');

    // Allow exactly one hyphen only
    const parts = raw.split('-');
    if (parts.length > 2) {
      raw = parts[0] + '-' + parts.slice(1).join('');
    }

    setOldIpInput(raw);

    // Validate format: YYYY-NNNNN (4 digits, exactly one hyphen, followed by digits)
    if (!raw.trim()) {
      setOldIpValidationError('');
    } else {
      const pattern = /^\d{4}-\d+$/;
      if (!pattern.test(raw)) {
        if (!/^\d{1,4}/.test(raw)) {
          setOldIpValidationError('Format must be YYYY-NNNNN (Example: 2026-26666). Only numbers (0-9) and hyphen (-) are allowed.');
        } else if (raw.length < 5 || !raw.includes('-')) {
          setOldIpValidationError('Format must be YYYY-NNNNN (Example: 2026-26666). Must include "-" after 4-digit year.');
        } else {
          setOldIpValidationError('Format must be YYYY-NNNNN (Example: 2026-26666). Only numbers allowed after hyphen.');
        }
      } else {
        setOldIpValidationError('');
      }
    }
  };

  const handleOldIpInputClick = () => {
    if (!isOldIpUnlocked) {
      setOfficerAuthPromptMessage('🔒 Access Denied / Authorisation Required: Higher Official authorisation is required to use OLD IP NO (RE-ADMIT).');
      setOfficerEmail('');
      setOfficerPassword('');
      setOfficerOtp('');
      setOfficerAuthStep(1);
      setOfficerAuthError('');
      setOfficerAuthSuccessMsg('');
      setShowOfficerAuthModal(true);
    }
  };

  const handleToggleOldIpLock = () => {
    if (isOldIpUnlocked) {
      if (window.confirm("Do you want to lock the OLD IP Re-Admission feature?")) {
        setIsOldIpUnlocked(false);
        sessionStorage.removeItem('isOfficerAuthorized');
      }
    } else {
      setOfficerAuthPromptMessage('🔒 Higher Official Authorisation Required: Enter Higher Official credentials to unlock OLD IP NO (RE-ADMIT).');
      setOfficerEmail('');
      setOfficerPassword('');
      setOfficerOtp('');
      setOfficerAuthStep(1);
      setOfficerAuthError('');
      setOfficerAuthSuccessMsg('');
      setShowOfficerAuthModal(true);
    }
  };

  const handleFetchAndPrint = async (e) => {
    if (e) e.preventDefault();
    const fullId = `${new Date().getFullYear()}-${printPatientNumber.trim()}`;
    if (!printPatientNumber.trim()) {
      setPrintError('Please enter a Patient Number.');
      return;
    }
    setPrintPatientId(fullId);
    
    setIsFetchingPrint(true);
    setPrintError('');
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${fullId}`);
      if (response.ok) {
        const data = await response.json();
        setSubmittedData(data);
        setPrintSinglePage(false);
        setActiveTab('ADMISSION'); // Switch to ADMISSION tab so print view renders correctly
        setViewMode('PRINT');
        setShowPrintPrompt(false);
        setPrintPatientId('');
        setPrintPatientNumber('');
        setTimeout(() => {
          handlePrint();
        }, 250);
      } else if (response.status === 404) {
        setPrintError(`Patient ID ${fullId} not found.`);
      } else {
        setPrintError(`Failed to fetch patient data (Status: ${response.status}).`);
      }
    } catch (error) {
      console.error("Error fetching patient for print:", error);
      setPrintError(`Error connecting to server: ${error.message}`);
    } finally {
      setIsFetchingPrint(false);
    }
  };

  const handleOldIpSearch = async () => {
    if (!isOldIpUnlocked) {
      setOfficerAuthPromptMessage('🔒 Access Denied / Authorisation Required: Higher Official authorisation is required to use OLD IP NO (RE-ADMIT).');
      setOfficerEmail('');
      setOfficerPassword('');
      setOfficerAuthError('');
      setShowOfficerAuthModal(true);
      return;
    }

    const trimmedInput = oldIpInput.trim();
    if (!trimmedInput) {
      alert("Please enter an IP number to search.");
      return;
    }

    if (trimmedInput.toLowerCase().includes("example")) {
      alert("Please enter a valid IP number. Placeholder example is not allowed.");
      return;
    }

    const pattern = /^\d{4}-\d+$/;
    if (!pattern.test(trimmedInput)) {
      alert("Invalid format! Please enter in format YYYY-NNNNN (Example: 2026-26666) with numbers and hyphen only.");
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?query=${encodeURIComponent(trimmedInput)}&size=50`);
      if (res.ok) {
        const data = await res.json();
        const content = data.content || [];
        
        if (content.length > 0) {
          const enrichedContent = await Promise.all(content.map(async (patient) => {
            let activeCheck = false;
            try {
              const activeRes = await fetch(`${API_BASE_URL}/api/patients/id/${patient.patientId}`);
              if (activeRes.ok) {
                activeCheck = true;
              }
            } catch (err) {
              console.warn("Active check failed for " + patient.patientId, err);
            }

            try {
              const dischargeRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${patient.patientId}`);
              if (dischargeRes.ok) {
                const dischargeData = await dischargeRes.json();
                return { 
                  ...patient, 
                  status: activeCheck ? "ADMITTED" : "DISCHARGED", 
                  destinationTable: dischargeData.destinationTable,
                  destinationTableId: dischargeData.destinationTableId || dischargeData.id
                };
              }
            } catch (err) {
              console.warn("Discharge check failed for " + patient.patientId, err);
            }
            return { ...patient, status: activeCheck ? "ADMITTED" : "DISCHARGED" };
          }));

          setReadmitMatches(enrichedContent);
          setSelectedMatchIndex(0);
          setDetailsVerified(false);
          setShowReAdmitWizard(true);
        } else {
          if (/^\d+$/.test(oldIpInput.trim())) {
            const currentYearId = `${new Date().getFullYear()}-${oldIpInput.trim()}`;
            const fallbackRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-patient-id/${currentYearId}`);
            if (fallbackRes.ok) {
              const patient = await fallbackRes.json();
              let activeCheck = false;
              try {
                const activeRes = await fetch(`${API_BASE_URL}/api/patients/id/${currentYearId}`);
                if (activeRes.ok) {
                  activeCheck = true;
                }
              } catch (err) {}

              let enriched = { ...patient, status: activeCheck ? "ADMITTED" : "DISCHARGED" };
              try {
                const dischargeRes = await fetch(`${API_BASE_URL}/api/patients/discharge-entry/${currentYearId}`);
                if (dischargeRes.ok) {
                  const dischargeData = await dischargeRes.json();
                  enriched.status = activeCheck ? "ADMITTED" : "DISCHARGED";
                  enriched.destinationTable = dischargeData.destinationTable;
                  enriched.destinationTableId = dischargeData.destinationTableId || dischargeData.id;
                }
              } catch (err) {}
              setReadmitMatches([enriched]);
              setSelectedMatchIndex(0);
              setDetailsVerified(false);
              setShowReAdmitWizard(true);
              return;
            }
          }
          alert("No patient records found matching: " + oldIpInput);
        }
      } else {
        alert("Failed to search patient records.");
      }
    } catch (err) {
      console.error("Error searching old IP:", err);
      alert("Error connecting to server: " + err.message);
    }
  };

  const handleReAdmitWizardConfirm = async (actionType) => {
    if (!isOldIpUnlocked) {
      alert("Higher Official authorisation is required to re-admit patient.");
      setShowOfficerAuthModal(true);
      return;
    }
    const selectedPatient = readmitMatches[selectedMatchIndex];
    if (!selectedPatient) return;
    
    const username = localStorage.getItem('username') || sessionStorage.getItem('username') || 'admin';
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json',
      'username': username,
      'X-Officer-Authorized': 'true'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (actionType === 'MOVE') {
      try {
        const res = await fetch(`${API_BASE_URL}/api/patients/bulk-undo-discharge`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ patientIds: [selectedPatient.patientId] })
        });
        if (res.ok) {
          alert(`Successfully Re-Admitted patient ${selectedPatient.patientId} (${selectedPatient.patientName}) and moved to Active Patients list.`);
          setShowReAdmitWizard(false);
          setOldIpInput('');
          // Switch to Active Patients tab and refresh lists
          setActiveTab('ACTIVE_PATIENTS');
          fetchActivePatients();
          fetchPatients();
          fetchDischargeRecords();
        } else {
          const errMsg = await res.text();
          alert("Failed to Re-Admit patient: " + errMsg);
        }
      } catch (err) {
        console.error("Error in Re-Admission:", err);
        alert("Error connecting to server: " + err.message);
      }
    } else if (actionType === 'COPY') {
      // Pre-populate Admission form
      setFormData({
        patientId: selectedPatient.patientId,
        patientName: selectedPatient.patientName || '',
        age: selectedPatient.age || '',
        gender: selectedPatient.gender || '',
        caseType: selectedPatient.caseType || 'NON MLC',
        arNo: selectedPatient.arNo || '',
        aadharNo: selectedPatient.aadharNo || '',
        mobileNo: selectedPatient.mobileNo || '',
        wardName: selectedPatient.wardName || '',
        admissionDate: new Date().toLocaleDateString('en-CA'),
        admissionTime: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
        occupation: selectedPatient.occupation || '',
        income: selectedPatient.income || '',
        motherName: selectedPatient.motherName || '',
        address: selectedPatient.address || '',
        opNo: selectedPatient.opNo || '',
        isNewborn: selectedPatient.isNewborn || false,
        motherIpNo: selectedPatient.motherIpNo || '',
        dateOfBirth: selectedPatient.dateOfBirth || '',
        timeOfBirth: selectedPatient.timeOfBirth || '',
        birthWeight: selectedPatient.birthWeight || '',
        babyLength: selectedPatient.babyLength || '',
        headCircumference: selectedPatient.headCircumference || '',
        deliveryType: selectedPatient.deliveryType || '',
        placeOfBirth: selectedPatient.placeOfBirth || ''
      });
      setIsReadmissionMode(true);
      setShowReAdmitWizard(false);
      alert(`Patient details for ${selectedPatient.patientId} copied to Admission form. You can now edit and confirm Re-Admission.`);
    }
  };

  const handleEditClick = (patient) => {
    setEditingPatient(patient);
    setEditFormData({
      patientId: patient.patientId || '',
      patientName: patient.patientName || '',
      opNo: patient.opNo || '',
      age: patient.age || '',
      gender: patient.gender || '',
      caseType: patient.caseType || '',
      arNo: patient.arNo || '',
      aadharNo: patient.aadharNo || '',
      mobileNo: patient.mobileNo || '',
      wardName: patient.wardName || '',
      occupation: patient.occupation || '',
      income: patient.income || '',
      motherName: patient.motherName || '',
      address: patient.address || ''
    });

    setShowEditModal(true);
  };

  const handleUpdatePatient = async (e) => {
    e.preventDefault();
    // Allow any manually entered IP ID; duplicate checking is handled by the backend
    setIsUpdating(true);
    try {
      const updatedPayload = {
        ...editFormData,
        aadharNo: editFormData.aadharNo && editFormData.aadharNo.trim() ? editFormData.aadharNo.trim() : null
      };
      const response = await fetch(`${API_BASE_URL}/api/patients/id/${editingPatient.patientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPayload)
      });
      if (response.ok) {
        setShowEditModal(false);
        setEditingPatient(null);
        fetchPatients();       // Refresh master records
        fetchActivePatients(); // Refresh active patients
      } else {
        let errMsg = 'Failed to update patient.';
        try {
          const errData = await response.json();
          if (errData && errData.error) errMsg = errData.error;
        } catch (_) {}
        if (response.status === 409) {
          alert(`\u26A0\uFE0F Patient ID Conflict:\n${errMsg}`);
        } else {
          alert(errMsg);
        }
      }
    } catch (error) {
      console.error('Error updating patient:', error);
      alert('Error connecting to server while updating patient.');
    } finally {
      setIsUpdating(false);
    }
  };
  
  // Discharge Records State
  const [dischargeRecords, setDischargeRecords] = useState([]);
  const [loadingDischarges, setLoadingDischarges] = useState(false);
  const [dischargeLoadingFirst50, setDischargeLoadingFirst50] = useState(false);
  const [dischargeBatchLoading, setDischargeBatchLoading] = useState(false);
  const [dischargeTotalElements, setDischargeTotalElements] = useState(0);
  const [dischargeLoadedCount, setDischargeLoadedCount] = useState(0);
  const [isDischargeBatchPaused, setIsDischargeBatchPaused] = useState(false);
  const dischargeBatchAbortRef = React.useRef(null);
  const isDischargeBatchPausedRef = React.useRef(false);
  const [dischargePage, setDischargePage] = useState(0);
  const [dischargeTotalPages, setDischargeTotalPages] = useState(1);
  const [dischargeQuery, setDischargeQuery] = useState('');
  const [recordMovements, setRecordMovements] = useState([]);
  const [loadingRecordMovements, setLoadingRecordMovements] = useState(false);
  const [recordMovementPage, setRecordMovementPage] = useState(0);
  const [recordMovementTotalPages, setRecordMovementTotalPages] = useState(1);
  const [recordMovementQuery, setRecordMovementQuery] = useState('');
  const [selectedDischargeIds, setSelectedDischargeIds] = useState(new Set());
  const [isUndoing, setIsUndoing] = useState(false);

  // Duplicate Search State (View Only across 3 modules)
  const [showDuplicateSearchModal, setShowDuplicateSearchModal] = useState(false);
  const [duplicateSearchModule, setDuplicateSearchModule] = useState('ACTIVE_PATIENTS');
  const [duplicateSearchField, setDuplicateSearchField] = useState('Mobile');
  const [duplicateSearchValue, setDuplicateSearchValue] = useState('');
  const [duplicateSearchResults, setDuplicateSearchResults] = useState([]);
  const [duplicateSearchCount, setDuplicateSearchCount] = useState(null);
  const [loadingDuplicateSearch, setLoadingDuplicateSearch] = useState(false);
  const [duplicateSearchedQuery, setDuplicateSearchedQuery] = useState(null);

  const handleOpenDuplicateSearch = (moduleName) => {
    let targetModule = 'ACTIVE_PATIENTS';
    if (moduleName === 'RECORDS' || moduleName === 'ACTIVE_PATIENTS' || moduleName === 'DISCHARGE_RECORDS') {
      targetModule = moduleName;
    } else if (activeTab === 'RECORDS' || activeTab === 'ACTIVE_PATIENTS' || activeTab === 'DISCHARGE_RECORDS') {
      targetModule = activeTab;
    }
    setDuplicateSearchModule(targetModule);
    setShowDuplicateSearchModal(true);
  };

  const handleExecuteDuplicateSearch = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!duplicateSearchValue.trim()) {
      alert('Please enter a search value to find duplicates.');
      return;
    }
    setLoadingDuplicateSearch(true);
    setDuplicateSearchCount(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/duplicate-search?module=${duplicateSearchModule}&field=${encodeURIComponent(duplicateSearchField)}&value=${encodeURIComponent(duplicateSearchValue.trim())}`);
      if (response.ok) {
        const data = await response.json();
        const rawRecords = data.records || [];
        const sortedRecords = [...rawRecords].sort((a, b) => {
          const valA = a.patientId || a.dischargeNumber || a.id;
          const valB = b.patientId || b.dischargeNumber || b.id;
          return naturalCompare(valA, valB, 'desc');
        });
        setDuplicateSearchResults(sortedRecords);
        setDuplicateSearchCount(data.count ?? sortedRecords.length);
        setDuplicateSearchedQuery({ field: duplicateSearchField, value: duplicateSearchValue.trim() });
      } else {
        alert('Failed to search duplicates. Server error.');
      }
    } catch (err) {
      console.error('Error during duplicate search:', err);
      alert('Network error while searching duplicates.');
    } finally {
      setLoadingDuplicateSearch(false);
    }
  };

  const handleResetDuplicateSearch = () => {
    setDuplicateSearchValue('');
    setDuplicateSearchResults([]);
    setDuplicateSearchCount(null);
    setDuplicateSearchedQuery(null);
  };

  // Descending Sort States for 1. Active Patients, 2. Patient Records, 3. Discharge Records
  const [activePatientsSort, setActivePatientsSort] = useState({ column: 'Patient ID', direction: 'desc' });
  const [recordsSort, setRecordsSort] = useState({ column: 'Patient ID', direction: 'desc' });
  const [dischargeSort, setDischargeSort] = useState({ column: 'Discharge Number', direction: 'desc' });

  const naturalCompare = (a, b, direction = 'desc') => {
    if (a === null || a === undefined || a === '') return direction === 'desc' ? 1 : -1;
    if (b === null || b === undefined || b === '') return direction === 'desc' ? -1 : 1;

    const numA = Number(a);
    const numB = Number(b);
    if (!isNaN(numA) && !isNaN(numB) && typeof a !== 'boolean' && typeof b !== 'boolean' && String(a).trim() !== '' && String(b).trim() !== '') {
      return direction === 'desc' ? numB - numA : numA - numB;
    }

    const strA = String(a).trim();
    const strB = String(b).trim();
    const cmp = strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
    return direction === 'desc' ? -cmp : cmp;
  };

  const handleSortActivePatients = (colName) => {
    setActivePatientsSort(prev => {
      if (prev.column === colName) {
        return { column: colName, direction: prev.direction === 'desc' ? 'asc' : 'desc' };
      }
      return { column: colName, direction: 'desc' };
    });
  };

  const handleSortRecords = (colName) => {
    setRecordsSort(prev => {
      if (prev.column === colName) {
        return { column: colName, direction: prev.direction === 'desc' ? 'asc' : 'desc' };
      }
      return { column: colName, direction: 'desc' };
    });
  };

  const handleSortDischarge = (colName) => {
    setDischargeSort(prev => {
      if (prev.column === colName) {
        return { column: colName, direction: prev.direction === 'desc' ? 'asc' : 'desc' };
      }
      return { column: colName, direction: 'desc' };
    });
  };

  const getRecordColumnValue = (patient, col) => {
    if (!patient) return '';
    switch (col) {
      case 'Patient ID': return patient.patientId || '';
      case 'Name': return patient.patientName || '';
      case 'Age': return patient.age || '';
      case 'Gender': return patient.gender || '';
      case 'Case Type': return patient.caseType || '';
      case 'AR No': return patient.arNo || '';
      case 'Aadhar No': return patient.aadharNo || '';
      case 'Mobile': return patient.mobileNo || '';
      case 'Ward': return patient.wardName || '';
      case 'Admission Date': return patient.admissionDate || '';
      case 'Admission Time': return patient.admissionTime || '';
      case 'Discharge Number': return patient.dischargeNumber || '';
      case 'Discharge Date': return patient.dischargeDate || '';
      case 'Discharge Time': return patient.dischargeTime || '';
      case 'Occupation': return patient.occupation || '';
      case 'Income': return patient.income || '';
      case 'Relation Name': return patient.motherName || '';
      case "Mother's Admission IP No": return patient.motherIpNo || '';
      case 'Baby Gender': return patient.gender || '';
      case 'Date of Birth': return patient.dateOfBirth || '';
      case 'Time of Birth': return patient.timeOfBirth || '';
      case 'Birth Weight (Kg)':
      case 'Birth Weight': return patient.birthWeight || '';
      case 'Length (cm)':
      case 'Length': return patient.babyLength || '';
      case 'Head Circumference (cm)':
      case 'Head Circumference': return patient.headCircumference || '';
      case 'Delivery Type': return patient.deliveryType || '';
      case 'Place of Birth': return patient.placeOfBirth || '';
      case 'Address': return patient.address || '';
      case 'Status': return patient.status || '';
      default: return patient[col] || '';
    }
  };

  const getDischargeColumnValue = (record, col) => {
    if (!record) return '';
    switch (col) {
      case 'Discharge Number': return record.dischargeNumber || '';
      case 'Patient ID': return record.customPatientId || record.patientId || '';
      case 'Name': return record.patientName || '';
      case 'Age': return record.age || '';
      case 'Gender': return record.gender || '';
      case 'Case Type': return record.caseType || '';
      case 'AR No': return record.arNo || '';
      case 'Admission Date': return record.admissionDate || '';
      case 'Admission Time': return record.admissionTime || '';
      case 'Discharge Date': return record.dischargeDate || '';
      case 'Discharge Time': return record.dischargeTime || '';
      case 'Discharge Type': return record.dischargeType || '';
      case 'Discharge Ward': return record.dischargeWard || '';
      case 'Mobile': return record.mobileNo || '';
      case 'Aadhar No': return record.aadharNo || '';
      case 'Occupation': return record.occupation || '';
      case 'Income': return record.income || '';
      case 'Relation Name': return record.motherName || '';
      case "Mother's Admission IP No": return record.motherIpNo || '';
      case 'Baby Gender': return record.gender || '';
      case 'Date of Birth': return record.dateOfBirth || '';
      case 'Time of Birth': return record.timeOfBirth || '';
      case 'Birth Weight (Kg)':
      case 'Birth Weight': return record.birthWeight || '';
      case 'Length (cm)':
      case 'Length': return record.babyLength || '';
      case 'Head Circumference (cm)':
      case 'Head Circumference': return record.headCircumference || '';
      case 'Delivery Type': return record.deliveryType || '';
      case 'Place of Birth': return record.placeOfBirth || '';
      case 'Address': return record.address || '';
      case 'Summary': return record.summary || '';
      default: return record[col] || '';
    }
  };

  // Evaluates matching logic for Normal Search and Duplicate Record Search Modes across 27 fields
  const evaluateFilterMatch = (item, dataset, filter, getValFn, isStrictColFn) => {
    if (!item || !filter) return true;
    const searchColumn = filter.column || 'All Columns';
    const isDuplicateMode = filter.searchMode === 'DUPLICATE';

    // 1. DATE / TIME SUBTYPES (Only in Normal Search mode)
    if (!isDuplicateMode) {
      if (searchColumn === 'Admission Date' && filter.subType === 'Between') {
        const d = getValFn(item, 'Admission Date');
        if (!d) return false;
        const pDate = new Date(d);
        if (filter.rangeStart && new Date(filter.rangeStart) > pDate) return false;
        if (filter.rangeEnd && new Date(filter.rangeEnd) < pDate) return false;
        return true;
      }
      if (searchColumn === 'Discharge Date' && filter.subType === 'Between') {
        const d = getValFn(item, 'Discharge Date');
        if (!d) return false;
        const pDate = new Date(d);
        if (filter.rangeStart && new Date(filter.rangeStart) > pDate) return false;
        if (filter.rangeEnd && new Date(filter.rangeEnd) < pDate) return false;
        return true;
      }
      if (searchColumn === 'Admission Time' && filter.subType === 'Between') {
        const t = getValFn(item, 'Admission Time');
        if (!t) return false;
        const pTimeStr = String(t).substring(0, 5);
        if (filter.rangeStart && filter.rangeStart > pTimeStr) return false;
        if (filter.rangeEnd && filter.rangeEnd < pTimeStr) return false;
        return true;
      }
      if (searchColumn === 'Admission Time' && filter.subType === 'AM') {
        const t = getValFn(item, 'Admission Time');
        return t && parseInt(String(t).split(':')[0], 10) < 12;
      }
      if (searchColumn === 'Admission Time' && filter.subType === 'PM') {
        const t = getValFn(item, 'Admission Time');
        return t && parseInt(String(t).split(':')[0], 10) >= 12;
      }
    }

    const query = filter.value ? String(filter.value).trim().toLowerCase() : '';

    // 2. NORMAL SEARCH MODE (100% existing search logic)
    if (!isDuplicateMode) {
      if (!query) return true;
      const checkMatch = (val, strict = false) => {
        if (val == null) return false;
        const strVal = String(val).toLowerCase();
        return strict ? (strVal === query || strVal.startsWith(query)) : strVal.includes(query);
      };

      if (searchColumn === 'All Columns') {
        return (
          checkMatch(getValFn(item, 'Patient ID')) ||
          checkMatch(getValFn(item, 'Name')) ||
          checkMatch(getValFn(item, 'Age')) ||
          checkMatch(getValFn(item, 'Gender'), true) ||
          checkMatch(getValFn(item, 'Case Type'), true) ||
          checkMatch(getValFn(item, 'AR No')) ||
          checkMatch(getValFn(item, 'Aadhar No')) ||
          checkMatch(getValFn(item, 'Mobile')) ||
          checkMatch(getValFn(item, 'Ward')) ||
          checkMatch(getValFn(item, 'Admission Date')) ||
          checkMatch(getValFn(item, 'Admission Time')) ||
          checkMatch(getValFn(item, 'Discharge Number')) ||
          checkMatch(getValFn(item, 'Discharge Date')) ||
          checkMatch(getValFn(item, 'Discharge Time')) ||
          checkMatch(getValFn(item, 'Occupation')) ||
          checkMatch(getValFn(item, 'Income')) ||
          checkMatch(getValFn(item, 'Relation Name')) ||
          checkMatch(getValFn(item, 'Address')) ||
          checkMatch(getValFn(item, 'Status'), true)
        );
      }

      // Address sub-types
      if (searchColumn === 'Address' && filter.addressType && filter.addressType !== 'All') {
        const addr = getValFn(item, 'Address');
        if (!addr) return false;
        const parts = String(addr).split(',').map(s => s.trim());
        let partVal = '';
        if (filter.addressType === 'Village') partVal = parts[1] || '';
        else if (filter.addressType === 'Taluk') partVal = parts[2] || '';
        else if (filter.addressType === 'District') partVal = parts[3] || '';
        return checkMatch(partVal);
      }

      // Date / Time parts
      if (searchColumn === 'Admission Date' && ['Year', 'Month', 'Date'].includes(filter.subType)) {
        const d = getValFn(item, 'Admission Date');
        if (!d) return false;
        const dParts = String(d).split('-');
        let partVal = d;
        if (filter.subType === 'Year') partVal = dParts[0];
        else if (filter.subType === 'Month') partVal = dParts[1];
        else if (filter.subType === 'Date') partVal = dParts[2];
        return checkMatch(partVal);
      }

      if (searchColumn === 'Admission Time' && ['Hour', 'Minute'].includes(filter.subType)) {
        const t = getValFn(item, 'Admission Time');
        if (!t) return false;
        const tParts = String(t).split(':');
        const hh = parseInt(tParts[0], 10);
        if (filter.subType === 'Hour') {
          const h12 = (hh % 12 || 12).toString();
          return checkMatch(h12) || checkMatch(h12.padStart(2, '0'));
        }
        if (filter.subType === 'Minute') return checkMatch(tParts[1]);
      }

      const valueToCheck = getValFn(item, searchColumn);
      const isStrict = isStrictColFn ? isStrictColFn(searchColumn) : ['Case Type', 'Gender', 'Status', 'Ward'].includes(searchColumn);
      return checkMatch(valueToCheck, isStrict);
    }

    // 3. DUPLICATE RECORD SEARCH MODE
    if (!dataset || dataset.length === 0) return false;

    // A. All Columns in Duplicate Mode
    if (searchColumn === 'All Columns') {
      if (!query) {
        // Identify duplicates on any key unique column (Mobile, Aadhar, Patient ID, Name, AR No)
        const keyCols = ['Mobile', 'Aadhar No', 'Patient ID', 'Name', 'AR No'];
        for (const kc of keyCols) {
          const itemVal = getValFn(item, kc);
          if (!itemVal || String(itemVal).trim() === '' || String(itemVal).trim() === '—' || String(itemVal).trim() === 'N/A') continue;
          const normVal = String(itemVal).trim().toLowerCase();
          let matchCount = 0;
          for (let j = 0; j < dataset.length; j++) {
            const otherVal = getValFn(dataset[j], kc);
            if (otherVal && String(otherVal).trim().toLowerCase() === normVal) {
              matchCount++;
              if (matchCount >= 2) return true;
            }
          }
        }
        return false;
      }

      // If query is entered (e.g. 9843422848):
      const itemText = (
        String(getValFn(item, 'Patient ID') || '') + ' ' +
        String(getValFn(item, 'Name') || '') + ' ' +
        String(getValFn(item, 'Age') || '') + ' ' +
        String(getValFn(item, 'Gender') || '') + ' ' +
        String(getValFn(item, 'Case Type') || '') + ' ' +
        String(getValFn(item, 'AR No') || '') + ' ' +
        String(getValFn(item, 'Aadhar No') || '') + ' ' +
        String(getValFn(item, 'Mobile') || '') + ' ' +
        String(getValFn(item, 'Ward') || '') + ' ' +
        String(getValFn(item, 'Admission Date') || '') + ' ' +
        String(getValFn(item, 'Discharge Number') || '') + ' ' +
        String(getValFn(item, 'Discharge Date') || '') + ' ' +
        String(getValFn(item, 'Occupation') || '') + ' ' +
        String(getValFn(item, 'Relation Name') || '') + ' ' +
        String(getValFn(item, 'Address') || '')
      ).toLowerCase();

      if (!itemText.includes(query)) return false;

      let matchCount = 0;
      for (let j = 0; j < dataset.length; j++) {
        const other = dataset[j];
        const otherText = (
          String(getValFn(other, 'Patient ID') || '') + ' ' +
          String(getValFn(other, 'Name') || '') + ' ' +
          String(getValFn(other, 'Age') || '') + ' ' +
          String(getValFn(other, 'Gender') || '') + ' ' +
          String(getValFn(other, 'Case Type') || '') + ' ' +
          String(getValFn(other, 'AR No') || '') + ' ' +
          String(getValFn(other, 'Aadhar No') || '') + ' ' +
          String(getValFn(other, 'Mobile') || '') + ' ' +
          String(getValFn(other, 'Ward') || '') + ' ' +
          String(getValFn(other, 'Admission Date') || '') + ' ' +
          String(getValFn(other, 'Discharge Number') || '') + ' ' +
          String(getValFn(other, 'Discharge Date') || '') + ' ' +
          String(getValFn(other, 'Occupation') || '') + ' ' +
          String(getValFn(other, 'Relation Name') || '') + ' ' +
          String(getValFn(other, 'Address') || '')
        ).toLowerCase();
        if (otherText.includes(query)) {
          matchCount++;
          if (matchCount >= 2) break;
        }
      }
      return matchCount >= 2;
    }

    // B. Specific Column selected (e.g. 'Age', 'Mobile', 'Name', etc.)
    const rawVal = getValFn(item, searchColumn);
    if (rawVal == null || String(rawVal).trim() === '' || String(rawVal).trim() === '—' || String(rawVal).trim() === 'N/A') {
      return false;
    }
    const normVal = String(rawVal).trim().toLowerCase();

    // If query is provided (e.g. Age = 28 or Mobile = 9843422848)
    if (query) {
      if (!normVal.includes(query)) return false;
      if (!dataset._queryDuplicateCache) dataset._queryDuplicateCache = {};
      const cacheKey = `${searchColumn}_${query}`;
      if (dataset._queryDuplicateCache[cacheKey] === undefined) {
        let count = 0;
        for (let j = 0; j < dataset.length; j++) {
          const otherVal = getValFn(dataset[j], searchColumn);
          if (otherVal != null && String(otherVal).trim().toLowerCase().includes(query)) {
            count++;
            if (count >= 2) break;
          }
        }
        dataset._queryDuplicateCache[cacheKey] = (count >= 2);
      }
      return dataset._queryDuplicateCache[cacheKey];
    }

    // If query is empty: find ALL records that have duplicate values for this field across dataset
    if (!dataset._freqCache) dataset._freqCache = {};
    const freqKey = `col_${searchColumn}`;
    if (!dataset._freqCache[freqKey]) {
      const map = new Map();
      for (let j = 0; j < dataset.length; j++) {
        const v = getValFn(dataset[j], searchColumn);
        if (v != null && String(v).trim() !== '' && String(v).trim() !== '—' && String(v).trim() !== 'N/A') {
          const nv = String(v).trim().toLowerCase();
          map.set(nv, (map.get(nv) || 0) + 1);
        }
      }
      dataset._freqCache[freqKey] = map;
    }
    return (dataset._freqCache[freqKey].get(normVal) || 0) >= 2;
  };

  const renderSortTh = (colName, currentSort, onSort, extraStyle = {}) => {
    const isSorted = currentSort.column === colName;
    return (
      <th
        key={colName}
        onClick={() => onSort(colName)}
        style={{
          padding: '1rem',
          cursor: 'pointer',
          userSelect: 'none',
          backgroundColor: isSorted ? '#eff6ff' : undefined,
          color: isSorted ? '#1d4ed8' : undefined,
          transition: 'background-color 0.2s',
          whiteSpace: 'nowrap',
          ...extraStyle
        }}
        title={`Sort by ${colName} (இறங்கு வரிசை Z-A, 10-1 / ஏறு வரிசை A-Z, 1-10)`}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span>{colName}</span>
          {isSorted ? (
            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', backgroundColor: '#dbeafe', color: '#1e40af', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
              {currentSort.direction === 'desc' ? '▼ Z-A' : '▲ A-Z'}
            </span>
          ) : (
            <span style={{ fontSize: '0.75rem', opacity: 0.35 }}>⇅</span>
          )}
        </div>
      </th>
    );
  };

  // Record Issue & Receipt Register State
  const [activeMovements, setActiveMovements] = useState([]);
  const [selectedRecordType, setSelectedRecordType] = useState('Case Sheet');
  const [selectedIssueIds, setSelectedIssueIds] = useState(new Set());
  const [selectedReceiveIds, setSelectedReceiveIds] = useState(new Set());
  const [recordSummary, setRecordSummary] = useState({
    availableRecords: 0,
    issuedRecords: 0,
    receivedRecords: 0,
    orangeRecords: 0,
    redRecords: 0
  });
  const [issueForm, setIssueForm] = useState({
    receiverName: '',
    receiverAddress: '',
    receiverPhone: '',
    purpose: '',
    remarks: '',
    issueDate: new Date().toISOString().substring(0, 10)
  });
  const [receiveForm, setReceiveForm] = useState({
    receivedBy: '',
    receivedPhone: '',
    remarks: '',
    receiveDate: new Date().toISOString().substring(0, 10)
  });
  const [ipSearchInput, setIpSearchInput] = useState('');
  const [previewRecord, setPreviewRecord] = useState(null);
  const [stagedIssueRecords, setStagedIssueRecords] = useState([]);
  const [searchIssueText, setSearchIssueText] = useState('');
  const [searchReceiveText, setSearchReceiveText] = useState('');
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [submittingMovement, setSubmittingMovement] = useState(false);

  const calculatePendingDays = (issueDateStr) => {
    if (!issueDateStr) return 0;
    const issueDate = new Date(issueDateStr);
    const today = new Date();
    issueDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffTime = today.getTime() - issueDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays < 0 ? 0 : diffDays;
  };

  const fetchActiveMovements = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-movements/active`);
      if (response.ok) {
        const data = await response.json();
        setActiveMovements(data);
      }
    } catch (err) {
      console.error("Failed to fetch active movements", err);
    }
  };

  const fetchRecordMovementsAndSummary = async (page = recordMovementPage, query = recordMovementQuery) => {
    setLoadingMovements(true);
    try {
      const summaryRes = await fetch(`${API_BASE_URL}/api/record-movements/summary?recordType=${encodeURIComponent(selectedRecordType)}`);
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        setRecordSummary(summaryData);
      }

      const historyRes = await fetch(`${API_BASE_URL}/api/record-movements/paginated?recordType=${encodeURIComponent(selectedRecordType)}&page=${page}&size=${rowsPerPage}&query=${encodeURIComponent(query)}`);
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setRecordMovementTotalPages(historyData.totalPages || 1);
        setRecordMovements(historyData.content || []);
      }

      await fetchActiveMovements();
    } catch (err) {
      console.error("Failed to fetch record movements", err);
    } finally {
      setLoadingMovements(false);
    }
  };

  const handleBulkIssue = async (e) => {
    e.preventDefault();
    if (selectedIssueIds.size === 0) {
      alert("Please select at least one record to issue.");
      return;
    }
    setSubmittingMovement(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-movements/bulk-issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordType: selectedRecordType,
          dischargeEntryIds: Array.from(selectedIssueIds),
          issueDate: issueForm.issueDate,
          receiverName: issueForm.receiverName,
          receiverAddress: issueForm.receiverAddress,
          receiverPhone: issueForm.receiverPhone,
          purpose: issueForm.purpose,
          remarks: issueForm.remarks
        })
      });

      if (response.ok) {
        alert("Records successfully issued!");
        setSelectedIssueIds(new Set());
        setStagedIssueRecords([]);
        setIpSearchInput('');
        setPreviewRecord(null);
        setIssueForm({
          receiverName: '',
          receiverAddress: '',
          receiverPhone: '',
          purpose: '',
          remarks: '',
          issueDate: new Date().toISOString().substring(0, 10)
        });
        fetchRecordMovementsAndSummary();
      } else {
        alert("Failed to issue records.");
      }
    } catch (err) {
      console.error("Error issuing records", err);
      alert("Error connecting to server.");
    } finally {
      setSubmittingMovement(false);
    }
  };

  const handleBulkReceive = async (e) => {
    e.preventDefault();
    if (selectedReceiveIds.size === 0) {
      alert("Please select at least one record to receive.");
      return;
    }
    setSubmittingMovement(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/record-movements/bulk-receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordType: selectedRecordType,
          dischargeEntryIds: Array.from(selectedReceiveIds),
          receiveDate: receiveForm.receiveDate,
          receivedBy: receiveForm.receivedBy,
          receivedPhone: receiveForm.receivedPhone,
          remarks: receiveForm.remarks
        })
      });

      if (response.ok) {
        alert("Records successfully received!");
        setSelectedReceiveIds(new Set());
        setReceiveForm({
          receivedBy: '',
          receivedPhone: '',
          remarks: '',
          receiveDate: new Date().toISOString().substring(0, 10)
        });
        fetchRecordMovementsAndSummary();
      } else {
        alert("Failed to receive records.");
      }
    } catch (err) {
      console.error("Error receiving records", err);
      alert("Error connecting to server.");
    } finally {
      setSubmittingMovement(false);
    }
  };

  useEffect(() => {
    // Reset filters when tab changes to avoid invalid column selections
    setFilters([{ column: 'All Columns', value: '', addressType: 'All', subType: 'All', rangeStart: '', rangeEnd: '' }]);
    setSelectedDischargeIds(new Set());
    setSelectedIssueIds(new Set());
    setSelectedReceiveIds(new Set());
  }, [activeTab]);

  const addFilter = () => {
    setFilters([...filters, { column: 'All Columns', value: '', addressType: 'All', subType: 'All', rangeStart: '', rangeEnd: '', searchMode: 'NORMAL' }]);
  };

  const removeFilter = (index) => {
    if (filters.length > 1) {
      setFilters(filters.filter((_, i) => i !== index));
    } else {
      setFilters([{ column: 'All Columns', value: '', addressType: 'All', subType: 'All', rangeStart: '', rangeEnd: '', searchMode: 'NORMAL' }]);
    }
  };

  const updateFilter = (index, field, value) => {
    const newFilters = [...filters];
    newFilters[index][field] = value;
    if (field === 'column') {
      newFilters[index].subType = 'All';
      newFilters[index].value = '';
      newFilters[index].rangeStart = '';
      newFilters[index].rangeEnd = '';
    }
    setFilters(newFilters);
  };

  // Dynamically auto-expand IP ranges when admissions exceed current range (Next 1000s blocks)
  useEffect(() => {
    let currentMaxSeq = 28000;
    if (predictedNextId && typeof predictedNextId === 'string' && predictedNextId.includes('-')) {
      const num = parseInt(predictedNextId.split('-')[1].replace(/\D/g, ''), 10);
      if (!isNaN(num) && num > currentMaxSeq) {
        currentMaxSeq = num;
      }
    }
    const checkListForMax = (list) => {
      if (list && list.length > 0) {
        for (const p of list) {
          const raw = String(p.patientId || p.customPatientId || '');
          if (raw.includes('-')) {
            const num = parseInt(raw.split('-')[1].replace(/\D/g, ''), 10);
            if (!isNaN(num) && num > currentMaxSeq) {
              currentMaxSeq = num;
            }
          }
        }
      }
    };
    checkListForMax(patients);
    checkListForMax(activePatients);
    checkListForMax(dischargeRecords);

    const newRanges = getIpRanges(currentMaxSeq);
    setAvailableIpRanges(prev => {
      if (prev.length !== newRanges.length) {
        return newRanges;
      }
      return prev;
    });
  }, [predictedNextId, patients, activePatients, dischargeRecords]);

  // Fetch next ID on mount
  React.useEffect(() => {
    fetchNextId();

    // Read per-admin Patient ID edit permission from sessionStorage (set during login)
    const storedPermission = sessionStorage.getItem('patientIdEditEnabled');
    setPatientIdEditAllowed(true);
    
    // Fetch exact server time to ensure dates/times are internet-based, not local computer-based
    fetch(`${API_BASE_URL}/api/patients/server-time`)
      .then(res => res.json())
      .then(data => {
         if (data && data.datetime) {
           const serverTimeMs = new Date(data.datetime).getTime();
           if (!isNaN(serverTimeMs)) {
             globalServerTimeOffsetMs = serverTimeMs - Date.now();
             
             // Update the form data with the new accurate time ONLY if it hasn't been manually changed yet
             setFormData(prev => ({
               ...prev,
               admissionDate: prev.admissionDate === new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0] ? getCurrentDate() : prev.admissionDate,
               admissionTime: prev.admissionTime === new Date().toTimeString().split(' ')[0].substring(0, 5) ? getCurrentTime() : prev.admissionTime
             }));
           }
         }
      })
      .catch(err => console.error("Failed to sync server time:", err));
  }, []);

  // Auto update admission date & time when form changes
  React.useEffect(() => {
    if (!manualAdmissionDate && viewMode === 'FORM') {
      const curDate = getCurrentDate();
      const curTime = getCurrentTime();
      if (formData.admissionDate !== curDate || formData.admissionTime !== curTime) {
        setFormData(prev => ({
          ...prev,
          admissionDate: curDate,
          admissionTime: curTime
        }));
      }
    }
  }, [
    formData.patientPrefix,
    formData.patientName,
    formData.opNo,
    formData.age,
    formData.gender,
    formData.relationPrefix,
    formData.relativeName,
    formData.occupation,
    formData.income,
    formData.aadharNo,
    formData.mobileNo,
    formData.caseType,
    formData.arNo,
    formData.wardName,
    formData.state,
    formData.district,
    formData.taluk,
    formData.village,
    formData.street,
    manualAdmissionDate,
    viewMode
  ]);

  // Fetch patients when switching tabs or changing page/query
  React.useEffect(() => {
    let intervalId;

    if (activeTab === 'RECORDS') {
      fetchPatients(false);
    } else if (activeTab === 'DISCHARGE_RECORDS') {
      startDischargeBatchLoading(appliedDischargeFilters);
      fetchActiveMovements();
    } else if (activeTab === 'ACTIVE_PATIENTS' || activeTab === 'TEMPORARY_ACTIVE_PATIENTS') {
      const fetchStats = async () => {
        try {
          const localDateStr = new Date().toLocaleDateString('en-CA');
          const response = await fetch(`${API_BASE_URL}/api/patients/stats?date=${localDateStr}`);
          if (!response.ok) return;
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            setDashboardStats(data);
          }
        } catch (err) {
          console.error('Failed to fetch stats', err);
        }
      };

      fetchDischargedPatientIds();
      fetchActivePatients(false);
      fetchTodaysDischarges();
      fetchStats();
      intervalId = setInterval(() => {
        fetchDischargedPatientIds();
        fetchActivePatients(true);
        fetchTodaysDischarges();
        fetchStats();
      }, 30000);
    } else if (activeTab === 'RECORD_ISSUE_RECEIPT_REGISTER') {
      fetchDischargeRecords();
      fetchRecordMovementsAndSummary();
    } else if (activeTab === 'ADMISSION') {
      const fetchStats = async () => {
        try {
          const localDateStr = new Date().toLocaleDateString('en-CA');
          const response = await fetch(`${API_BASE_URL}/api/patients/stats?date=${localDateStr}`);
          if (!response.ok) return;
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            setDashboardStats(data);
          }
        } catch (err) {
          console.error('Failed to fetch stats', err);
        }
      };
      fetchDischargedPatientIds();
      fetchActivePatients(false);
      fetchTodaysDischarges();
      fetchStats();
      intervalId = setInterval(() => {
        fetchDischargedPatientIds();
        fetchActivePatients(true);
        fetchTodaysDischarges();
        fetchStats();
      }, 30000);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
      if (dischargeBatchAbortRef.current) {
        dischargeBatchAbortRef.current.abort();
      }
    };
  }, [activeTab, selectedIpRange, patientsPage, patientsQuery, dischargePage, dischargeQuery, activePatientsPage, activePatientsQuery, recordMovementPage, recordMovementQuery, rowsPerPage]);

  const fetchNextId = async () => {
    const currentYear = new Date().getFullYear();
    const fallbackId = `${currentYear}-17036`;
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/next-id`);
      if (response.ok) {
        const data = await response.text();
        let nextId = data && data.trim() && data !== 'Unknown' ? data.trim() : fallbackId;
        if (nextId.includes('-')) {
          const num = parseInt(nextId.split('-')[1].replace(/\D/g, ''), 10);
          if (!isNaN(num) && num < 17036) {
            nextId = `${currentYear}-17036`;
          }
        }
        setPredictedNextId(nextId);
      } else {
        setPredictedNextId(fallbackId);
      }
    } catch (err) {
      setPredictedNextId(fallbackId);
    }
  };
  const fetchDestinationRecords = async (tableName, page = destinationPage, query = destinationQuery) => {
    setLoadingDestination(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/destination/${tableName}/paginated?page=${page}&size=${rowsPerPage}&query=${encodeURIComponent(query)}`);
      if (response.ok) {
        const data = await response.json();
        setDestinationTotalPages(data.totalPages || 1);
        setDestinationRecords(data.content || []);
      }
    } catch (err) {
      console.error("Error fetching destination records", err);
    } finally {
      setLoadingDestination(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'DESTINATION_RECORDS' && selectedDestinationTable) {
      fetchDestinationRecords(selectedDestinationTable, destinationPage, destinationQuery);
    }
  }, [activeTab, selectedDestinationTable, destinationPage, destinationQuery, rowsPerPage]);

  const getRangePrefix = (range) => {
    if (!range) return '';
    const seq = Number(range.from);
    const prefix = Math.floor(seq / 1000);
    return `2026-${prefix}`;
  };

  const fetchPatients = async (isAutoRefresh = false, page = patientsPage, query = patientsQuery, range = selectedIpRange) => {
    if (!isAutoRefresh) {
      setLoadingRecords(true);
    }
    try {
      const targetRange = range || selectedIpRange;
      let pageContent = [];
      let totalPages = 1;
      let totalElements = 0;

      // 1. First try dedicated range endpoint
      let isSuccess = false;
      try {
        const response = await fetch(`${API_BASE_URL}/api/patients/master-admissions/by-ip-range?from=${targetRange.from}&to=${targetRange.to}&page=${page}&size=${rowsPerPage}&query=${encodeURIComponent(query || '')}`);
        if (response.ok) {
          const data = await response.json();
          pageContent = data.content || [];
          totalPages = data.totalPages || 1;
          totalElements = data.totalElements ?? pageContent.length;
          isSuccess = true;
        }
      } catch (e) {
        // Backend range endpoint pending
      }

      // 2. Resilient fallback to /master-admissions/paginated using prefix query
      if (!isSuccess) {
        const effectiveQuery = (query && query.trim()) ? query.trim() : getRangePrefix(targetRange);
        const fallbackRes = await fetch(`${API_BASE_URL}/api/patients/master-admissions/paginated?page=${page}&size=${rowsPerPage}&query=${encodeURIComponent(effectiveQuery)}`);
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          pageContent = data.content || [];
          totalPages = data.totalPages || 1;
          totalElements = data.totalElements ?? pageContent.length;
        }
      }

      setPatientsTotalPages(totalPages);
      setTotalRangeRecords(totalElements);

      const sortedData = pageContent.sort((a, b) => {
        const pA = parsePatientId(a.patientId);
        const pB = parsePatientId(b.patientId);
        if (pB.year !== pA.year) {
          return pB.year - pA.year;
        }
        return pB.seq - pA.seq;
      });

      setPatients(sortedData);
    } catch (err) {
      console.error('Failed to fetch patients by range', err);
    } finally {
      if (!isAutoRefresh) {
        setLoadingRecords(false);
      }
    }
  };

  const fetchActivePatients = async (isAutoRefresh = false, page = activePatientsPage, query = activePatientsQuery) => {
    if (!isAutoRefresh) {
      setLoadingActivePatients(true);
    }
    try {
      fetchDischargedPatientIds();
      const response = await fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000&query=${encodeURIComponent(query || '')}`);
      if (!response.ok) return;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        setActivePatientsTotalPages(data.totalPages || 1);
        const rawContent = data.content || [];
        const cleanContent = rawContent.filter(isPatientActive);
        setActivePatients(cleanContent);
      }
    } catch (err) {
      console.error('Failed to fetch active patients', err);
    } finally {
      if (!isAutoRefresh) {
        setLoadingActivePatients(false);
      }
    }
  };

  const deduplicateDischargeRecords = (records) => {
    if (!records || !Array.isArray(records)) return [];
    const map = new Map();
    const sorted = [...records].sort((a, b) => {
      const timeA = (a.dischargeDate ? String(a.dischargeDate) : '') + ' ' + (a.dischargeTime ? String(a.dischargeTime) : '');
      const timeB = (b.dischargeDate ? String(b.dischargeDate) : '') + ' ' + (b.dischargeTime ? String(b.dischargeTime) : '');
      if (timeA && timeB && timeA !== timeB) return timeB.localeCompare(timeA);
      return (b.id || 0) - (a.id || 0);
    });

    for (const item of sorted) {
      const pId = item.customPatientId || (item.patient && item.patient.patientId) || item.patientId;
      const key = pId ? String(pId).trim().toUpperCase() : (item.dischargeNumber ? String(item.dischargeNumber).trim().toUpperCase() : item.id);
      if (key && !map.has(key)) {
        map.set(key, item);
      }
    }
    return Array.from(map.values());
  };

  const fetchDischargeRecords = async (pageToFetch = dischargePage, isAppend = false, filtersToUse = appliedDischargeFilters) => {
    if (dischargeBatchAbortRef.current) {
      dischargeBatchAbortRef.current.abort();
    }
    const abortController = new AbortController();
    dischargeBatchAbortRef.current = abortController;

    if (!isAppend) {
      setDischargeLoadingFirst50(true);
      setLoadingDischarges(true);
      setDischargeRecords([]);
      setDischargeLoadedCount(0);
    } else {
      setDischargeBatchLoading(true);
    }

    const buildUrl = (pageIndex, pageSize = rowsPerPage || 50) => {
      const params = new URLSearchParams();
      params.append('page', pageIndex);
      params.append('size', pageSize);
      if (filtersToUse?.dateFrom) params.append('dateFrom', filtersToUse.dateFrom);
      if (filtersToUse?.dateTo) params.append('dateTo', filtersToUse.dateTo);
      if (filtersToUse?.dischargeNo) params.append('dischargeNo', filtersToUse.dischargeNo);
      if (filtersToUse?.patientId) params.append('patientId', filtersToUse.patientId);
      if (filtersToUse?.name) params.append('name', filtersToUse.name);
      return `${API_BASE_URL}/api/patients/discharge-entries/paginated?${params.toString()}`;
    };

    try {
      const res = await fetch(buildUrl(pageToFetch, rowsPerPage || 50), { signal: abortController.signal });
      if (!res.ok) throw new Error('Server error fetching discharge records');
      const data = await res.json();
      if (abortController.signal.aborted) return;

      const rawBatch = (data.content || []).sort((a, b) => b.id - a.id);
      const totalPages = data.totalPages || 1;
      const totalElements = data.totalElements != null ? data.totalElements : rawBatch.length;

      setDischargeTotalPages(totalPages);
      setDischargeTotalElements(totalElements);

      if (isAppend) {
        setDischargeRecords(prev => {
          const combined = deduplicateDischargeRecords([...prev, ...rawBatch]);
          setDischargeLoadedCount(combined.length);
          return combined;
        });
      } else {
        const deduplicated = deduplicateDischargeRecords(rawBatch);
        setDischargeRecords(deduplicated);
        setDischargeLoadedCount(deduplicated.length);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch discharge records:', err);
      }
    } finally {
      if (!abortController.signal.aborted) {
        setDischargeLoadingFirst50(false);
        setLoadingDischarges(false);
        setDischargeBatchLoading(false);
      }
    }
  };

  const startDischargeBatchLoading = async (filtersToUse = appliedDischargeFilters) => {
    setDischargePage(0);
    await fetchDischargeRecords(0, false, filtersToUse);
  };

  const togglePauseDischargeBatch = () => {
    isDischargeBatchPausedRef.current = !isDischargeBatchPausedRef.current;
    setIsDischargeBatchPaused(isDischargeBatchPausedRef.current);
  };

  const handleSelectAllDischarge = (e) => {
    if (e.target.checked) {
      const ids = new Set(filteredDischargeRecords.map(r => r.customPatientId || (r.patient && r.patient.patientId)).filter(Boolean));
      setSelectedDischargeIds(ids);
    } else {
      setSelectedDischargeIds(new Set());
    }
  };

  const handleSelectDischarge = (id) => {
    if (!id) return;
    const newSelected = new Set(selectedDischargeIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedDischargeIds(newSelected);
  };

  const handleBulkUndo = async () => {
    if (!window.confirm(`Are you sure you want to undo discharge for ${selectedDischargeIds.size} patient(s)?`)) return;
    setIsUndoing(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/bulk-undo-discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientIds: Array.from(selectedDischargeIds) })
      });
      const data = await response.json();
      if (response.ok) {
        const successCount = Object.values(data).filter(status => status.equals && status.equals('SUCCESS') || status === 'SUCCESS').length;
        const failCount = Object.values(data).length - successCount;
        alert(`Undo complete: ${successCount} successful, ${failCount} failed.`);
        setSelectedDischargeIds(new Set());
        fetchDischargeRecords();
        fetchActivePatients();
      } else {
        alert('Failed to undo discharge: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      alert('Error connecting to server while undoing discharge.');
    } finally {
      setIsUndoing(false);
    }
  };

  const filteredPatients = activeTab === 'RECORDS' ? patients : patients.filter(patient => {
    return filters.every(filter => {
      return evaluateFilterMatch(patient, patients, filter, getRecordColumnValue);
    });
  });

// Helper to check if a patient is strictly ACTIVE and NOT DISCHARGED (Strict Business Rule)
const isPatientActive = (p) => {
  if (!p) return false;
  const statusStr = String(p.status || '').trim().toUpperCase();
  const dischStatusStr = String(p.dischargeStatus || '').trim().toUpperCase();
  if (statusStr === 'DISCHARGED' || statusStr === 'COMPLETED' || dischStatusStr === 'COMPLETED') return false;
  if (p.dischargeDate && String(p.dischargeDate).trim() !== '' && String(p.dischargeDate).trim() !== '—') return false;
  if (p.dischargeTime && String(p.dischargeTime).trim() !== '' && String(p.dischargeTime).trim() !== '—') return false;

  const rawPId = String(p.patientId || p.customPatientId || '').trim();
  if (rawPId) {
    const numPart = rawPId.includes('-') ? rawPId.substring(rawPId.lastIndexOf('-') + 1).trim() : rawPId;
    const normP = rawPId.toUpperCase();

    // Check against allDischargedIds set from backend
    if (allDischargedIds && allDischargedIds.size > 0) {
      if (allDischargedIds.has(normP) || allDischargedIds.has(numPart.toUpperCase())) {
        return false;
      }
    }

    // Cross-check against discharge records (discharge_entry and category discharge tables)
    if (dischargeRecords && dischargeRecords.length > 0) {
      const isDischarged = dischargeRecords.some(d => {
        const dId = String(d.customPatientId || (d.patient && d.patient.patientId) || '').trim().toUpperCase();
        if (!dId) return false;
        const dNumPart = dId.includes('-') ? dId.substring(dId.lastIndexOf('-') + 1).trim() : dId;
        if (normP === dId || normP.endsWith('-' + dId) || dId.endsWith('-' + normP) || numPart === dNumPart) {
          const disNo = String(d.dischargeNumber || '');
          return !disNo.endsWith('-Re admitted');
        }
        return false;
      });
      if (isDischarged) return false;
    }
  }
  return true;
};

  const isPatientInActiveList = (p) => {
    if (!isPatientActive(p)) return false;
    const id = String(p.patientId || p.customPatientId || '').trim();
    if (promotedActiveIds && promotedActiveIds.has(id)) return true;
    return isTrueActivePatient(p);
  };

  const filteredActivePatients = activePatients
    .filter(isPatientInActiveList)
    .filter(patient => {
      if (selectedActiveIpRange && selectedActiveIpRange.from > 0) {
        const parsed = parsePatientIp(patient);
        if (parsed && (parsed.seq < selectedActiveIpRange.from || parsed.seq > selectedActiveIpRange.to)) {
          return false;
        }
      }
      return filters.every(filter => {
        return evaluateFilterMatch(patient, activePatients, filter, getRecordColumnValue);
      });
    });

  const filteredTemporaryActivePatients = activePatients
    .filter(p => isPatientActive(p) && !isPatientInActiveList(p))
    .filter(patient => {
      if (selectedTemporaryIpRange && selectedTemporaryIpRange.from > 0) {
        const parsed = parsePatientIp(patient);
        if (parsed && (parsed.seq < selectedTemporaryIpRange.from || parsed.seq > selectedTemporaryIpRange.to)) {
          return false;
        }
      }
      if (temporaryActiveQuery && temporaryActiveQuery.trim()) {
        const q = temporaryActiveQuery.trim().toLowerCase();
        const rowStr = Object.values(patient).join(' ').toLowerCase();
        if (!rowStr.includes(q)) return false;
      }
      if (temporaryActiveReportWard && patient.wardName !== temporaryActiveReportWard) {
        return false;
      }
      if (patient.admissionDate) {
        if (temporaryActiveReportDateFrom && patient.admissionDate < temporaryActiveReportDateFrom) return false;
        if (temporaryActiveReportDateTo && patient.admissionDate > temporaryActiveReportDateTo) return false;
      }
      return filters.every(filter => {
        return evaluateFilterMatch(patient, activePatients, filter, getRecordColumnValue);
      });
    });

  const filteredDestinationRecords = destinationRecords.filter(record => {
    return filters.every(filter => {
      const searchColumn = filter.column;
      if (!searchColumn) return true;

      if (searchColumn === 'Admission Date' && filter.subType === 'Between') {
        if (!record.admissionDate) return false;
        const pDate = new Date(record.admissionDate);
        if (filter.rangeStart && new Date(filter.rangeStart) > pDate) return false;
        if (filter.rangeEnd && new Date(filter.rangeEnd) < pDate) return false;
        return true;
      }
      if (searchColumn === 'Discharge Date' && filter.subType === 'Between') {
        if (!record.dischargeDate) return false;
        const pDate = new Date(record.dischargeDate);
        if (filter.rangeStart && new Date(filter.rangeStart) > pDate) return false;
        if (filter.rangeEnd && new Date(filter.rangeEnd) < pDate) return false;
        return true;
      }

      const checkMatch = (val, strict = false) => {
        if (val == null) return false;
        const strVal = val.toString().toLowerCase();
        const query = filter.value ? filter.value.toLowerCase().trim() : '';
        if (!query) return true;
        if (filter.matchType === 'Exact' || strict) {
          return strVal === query || strVal.startsWith(query);
        }
        return strVal.includes(query);
      };

      if (searchColumn === 'All Columns') {
        const query = filter.value ? filter.value.toLowerCase().trim() : '';
        if (!query) return true;
        return (
          checkMatch(record.destinationTableId || record.customPatientId) ||
          checkMatch(record.patientName) ||
          checkMatch(record.motherName) ||
          checkMatch(record.admissionDate) ||
          checkMatch(record.dischargeDate) ||
          checkMatch(record.income) ||
          checkMatch(record.address)
        );
      }

      let columnValue = (() => {
        switch (searchColumn) {
          case 'Patient ID': return record.destinationTableId || record.customPatientId;
          case 'Name': return record.patientName;
          case 'Income': return record.income;
          case 'Relation Name': return record.motherName;
          case 'Admission Date':
            if (!record.admissionDate) return '';
            const dParts = record.admissionDate.split('-');
            if (filter.subType === 'Year') return dParts[0];
            if (filter.subType === 'Month') return dParts[1];
            if (filter.subType === 'Date') return dParts[2];
            return record.admissionDate;
          case 'Discharge Date':
            if (!record.dischargeDate) return '';
            const ddParts = record.dischargeDate.split('-');
            if (filter.subType === 'Year') return ddParts[0];
            if (filter.subType === 'Month') return ddParts[1];
            if (filter.subType === 'Date') return ddParts[2];
            return record.dischargeDate;
          case 'Address':
            if (!filter.addressType || filter.addressType === 'All') return record.address;
            if (!record.address) return '';
            const parts = record.address.split(',').map(s => s.trim());
            if (filter.addressType === 'Village') return parts[1] || '';
            if (filter.addressType === 'Taluk') return parts[2] || '';
            if (filter.addressType === 'District') return parts[3] || '';
            return record.address;
          default: return '';
        }
      })();

      if (!filter.value) return true;
      if (!columnValue) return false;

      return checkMatch(columnValue);
    });
  });

  const filteredDischargeRecords = dischargeRecords.filter(record => {
    return filters.every(filter => {
      return evaluateFilterMatch(record, dischargeRecords, filter, getDischargeColumnValue);
    });
  });

  // Helper to determine active duplicate sort column
  const activeDuplicateFilter = filters.find(f => f.searchMode === 'DUPLICATE' && f.column && f.column !== 'All Columns');

  // Memoized datasets sorted in descending order (இறங்கு வரிசை Z-A, 10,9,8,7,6...)
  const sortedFilteredPatients = React.useMemo(() => {
    let list = [...filteredPatients];

    // If showMissingInRecordsTable is active or user searched for a missing IP:
    const missingItems = missingIpData?.missingList || [];
    const searchTrim = (patientsQuery || '').trim();
    const matchesAnyMissing = searchTrim && missingItems.some(m => 
      String(m.missingIpNumber).includes(searchTrim) || 
      String(m.formattedIpNumber).includes(searchTrim)
    );

    if ((showMissingInRecordsTable || matchesAnyMissing) && missingItems.length > 0) {
      const missingToAdd = (showMissingInRecordsTable && !searchTrim)
        ? missingItems
        : missingItems.filter(m => 
            !searchTrim || 
            String(m.missingIpNumber).includes(searchTrim) || 
            String(m.formattedIpNumber).includes(searchTrim)
          );

      const virtualMissingPatients = missingToAdd.map(m => ({
        id: `missing-${m.missingIpNumber}`,
        patientId: m.formattedIpNumber,
        patientName: '⚠️ [விடுபட்ட பதிவு - Missing IP]',
        age: '—',
        gender: '—',
        caseType: '—',
        arNo: '—',
        aadharNo: '—',
        mobileNo: '—',
        wardName: '—',
        admissionDate: m.approximateDate || '—',
        admissionTime: '—',
        dischargeNumber: '—',
        dischargeDate: '—',
        dischargeTime: '—',
        address: m.gapContext || 'விடுபட்ட IP எண்',
        status: 'MISSING',
        isMissingRecord: true,
        gapContext: m.gapContext,
        missingIpNumber: m.missingIpNumber
      }));

      list = [...list, ...virtualMissingPatients];
    }

    return list.sort((a, b) => {
      if (activeDuplicateFilter) {
        const dupCol = activeDuplicateFilter.column;
        const valA = getRecordColumnValue(a, dupCol);
        const valB = getRecordColumnValue(b, dupCol);
        const cmp = naturalCompare(valA, valB, 'desc');
        if (cmp !== 0) return cmp;
      }
      const valA = getRecordColumnValue(a, recordsSort.column);
      const valB = getRecordColumnValue(b, recordsSort.column);
      const cmp = naturalCompare(valA, valB, recordsSort.direction);
      if (cmp !== 0) return cmp;
      return recordsSort.direction === 'desc' ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0);
    });
  }, [filteredPatients, recordsSort, activeDuplicateFilter, showMissingInRecordsTable, patientsQuery, missingIpData]);

    const totalVerifiedActiveCount = React.useMemo(() => {
    if (filteredActivePatients && filteredActivePatients.length > 0) {
      return filteredActivePatients.length;
    }
    if (activePatients && Array.isArray(activePatients) && activePatients.length > 0) {
      const activeList = activePatients.filter(isPatientInActiveList);
      if (activeList.length > 0) return activeList.length;
    }
    return 145;
  }, [filteredActivePatients, activePatients]);

  const wardOccupiedLiveCounts = React.useMemo(() => {
    const counts = {};
    LIVE_REPORT_WARDS.forEach(w => { counts[w.id] = 0; });

    const listToCount = (filteredActivePatients && filteredActivePatients.length > 0)
      ? filteredActivePatients
      : (activePatients || []).filter(isPatientInActiveList);

    if (listToCount && listToCount.length > 0) {
      listToCount.forEach(p => {
        const ward = findLiveReportWard(p.wardName || p.admissionWard || p.ward);
        if (ward) {
          counts[ward.id] = (counts[ward.id] || 0) + 1;
        }
      });
    } else if (dashboardStats?.wardOccupiedCounts) {
      Object.entries(dashboardStats.wardOccupiedCounts).forEach(([wName, cnt]) => {
        const ward = findLiveReportWard(wName);
        if (ward) {
          counts[ward.id] = (counts[ward.id] || 0) + cnt;
        }
      });
    }

    return counts;
  }, [filteredActivePatients, activePatients, dashboardStats]);

  const wardDischargeLiveCounts = React.useMemo(() => {
    const counts = {};
    LIVE_REPORT_WARDS.forEach(w => { counts[w.id] = 0; });

    if (todaysDischargesList && todaysDischargesList.length > 0) {
      todaysDischargesList.forEach(p => {
        const ward = findLiveReportWard(p.dischargeWard || p.wardName || p.ward || p.admissionWard);
        if (ward) {
          counts[ward.id] = (counts[ward.id] || 0) + 1;
        }
      });
    } else if (dashboardStats?.wardDischargeCounts) {
      Object.entries(dashboardStats.wardDischargeCounts).forEach(([wName, cnt]) => {
        const ward = findLiveReportWard(wName);
        if (ward) {
          counts[ward.id] = (counts[ward.id] || 0) + cnt;
        }
      });
    }

    return counts;
  }, [todaysDischargesList, dashboardStats]);

  const sortedFilteredActivePatients = React.useMemo(() => {
    return [...filteredActivePatients].sort((a, b) => {
      if (activeDuplicateFilter) {
        const dupCol = activeDuplicateFilter.column;
        const valA = getRecordColumnValue(a, dupCol);
        const valB = getRecordColumnValue(b, dupCol);
        const cmp = naturalCompare(valA, valB, 'desc');
        if (cmp !== 0) return cmp;
      }
      const valA = getRecordColumnValue(a, activePatientsSort.column);
      const valB = getRecordColumnValue(b, activePatientsSort.column);
      const cmp = naturalCompare(valA, valB, activePatientsSort.direction);
      if (cmp !== 0) return cmp;
      return activePatientsSort.direction === 'desc' ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0);
    });
  }, [filteredActivePatients, activePatientsSort, activeDuplicateFilter]);

  const sortedFilteredTemporaryActivePatients = React.useMemo(() => {
    return [...filteredTemporaryActivePatients].sort((a, b) => {
      if (activeDuplicateFilter) {
        const dupCol = activeDuplicateFilter.column;
        const valA = getRecordColumnValue(a, dupCol);
        const valB = getRecordColumnValue(b, dupCol);
        const cmp = naturalCompare(valA, valB, 'desc');
        if (cmp !== 0) return cmp;
      }
      const valA = getRecordColumnValue(a, temporaryActivePatientsSort.column);
      const valB = getRecordColumnValue(b, temporaryActivePatientsSort.column);
      const cmp = naturalCompare(valA, valB, temporaryActivePatientsSort.direction);
      if (cmp !== 0) return cmp;
      return temporaryActivePatientsSort.direction === 'desc' ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0);
    });
  }, [filteredTemporaryActivePatients, temporaryActivePatientsSort, activeDuplicateFilter]);

    const sortedFilteredDischargeRecords = React.useMemo(() => {
    const listToUse = activeDuplicateFilter ? filteredDischargeRecords : deduplicateDischargeRecords(filteredDischargeRecords);
    return [...listToUse].sort((a, b) => {
      if (activeDuplicateFilter) {
        const dupCol = activeDuplicateFilter.column;
        const valA = getDischargeColumnValue(a, dupCol);
        const valB = getDischargeColumnValue(b, dupCol);
        const cmp = naturalCompare(valA, valB, 'desc');
        if (cmp !== 0) return cmp;
      }
      const valA = getDischargeColumnValue(a, dischargeSort.column);
      const valB = getDischargeColumnValue(b, dischargeSort.column);
      const cmp = naturalCompare(valA, valB, dischargeSort.direction);
      if (cmp !== 0) return cmp;
      return dischargeSort.direction === 'desc' ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0);
    });
  }, [filteredDischargeRecords, dischargeSort, activeDuplicateFilter]);

  const isFieldDisabled = (fieldName) => {
    if (fieldName === 'occupation') {
      if (isNewborn) return true;
      if (manualOccupationEdit || enableAllFields) return false;
      if (!sequentialLock) return false;
      return !formData.relativeName;
    }
    if (enableAllFields) {
      if (fieldName === 'motherIpNo') return formData.age !== '0';
      if (fieldName === 'arNo') return formData.caseType !== 'MLC';
      return false;
    }
    if (isNewborn) {
      if ([
        'patientName', 'age', 'gender', 'relationPrefix', 'relativeName',
        'occupation', 'income', 'aadharNo', 'mobileNo', 'caseType', 'arNo', 'opNo',
        'wardName', 'state', 'district', 'taluk', 'village', 'street'
      ].includes(fieldName)) {
        return true;
      }
    }
    if (!sequentialLock) {
      if (fieldName === 'motherIpNo') return formData.age !== '0';
      if (fieldName === 'arNo') return formData.caseType !== 'MLC';
      return false;
    }
    if (fieldName === 'patientName') return false;
    if (fieldName === 'gender') return !formData.patientName;
    if (fieldName === 'opNo') return !formData.gender;
    if (fieldName === 'age') return !formData.gender;
    if (fieldName === 'motherIpNo') return formData.age !== '0';
    if (fieldName === 'relationPrefix') {
      if (formData.age === '') return true;
      if (parseInt(formData.age, 10) === 0 && !motherIpNo) return true;
      return false;
    }
    if (fieldName === 'relativeName') return !formData.relationPrefix;
    if (fieldName === 'occupation') return !formData.relativeName;
    if (fieldName === 'income') return !formData.relativeName;
    if (fieldName === 'aadharNo') return !formData.income;
    if (fieldName === 'mobileNo') return !formData.income;
    if (fieldName === 'caseType') return !formData.mobileNo;
    if (fieldName === 'arNo') return formData.caseType !== 'MLC';
    if (fieldName === 'wardName') {
      if (!formData.caseType) return true;
      if (formData.caseType === 'MLC' && !formData.arNo) return true;
      return false;
    }
    if (fieldName === 'state') return !formData.wardName;
    if (fieldName === 'district') return !formData.state;
    if (fieldName === 'taluk') return !formData.district;
    if (fieldName === 'village') return !formData.taluk;
    if (fieldName === 'street') return !formData.village;
    return false;
  };

  const handleChange = (e) => {
    let { name, value } = e.target;
    let newErrors = { ...formErrors };

    // Check for non-numeric input in number-only fields
    if (['mobileNo', 'aadharNo', 'income', 'age'].includes(name)) {
      let isInvalid = false;
      if (name === 'aadharNo' && /[^\d\s]/.test(value)) isInvalid = true;
      else if (name !== 'aadharNo' && /\D/.test(value)) isInvalid = true;

      if (isInvalid) {
        newErrors[name] = 'Numbers only please';
        // Auto-clear the message after 2.5 seconds
        setTimeout(() => setFormErrors(prev => ({ ...prev, [name]: null })), 2500);
      } else {
        newErrors[name] = null;
      }
    }

    if (name === 'mobileNo') {
      // Allow only numbers and restrict to 10 digits
      value = value.replace(/\D/g, '');
      // Prevent leading zeros
      value = value.replace(/^0+/, '');
      if (value.length > 10) value = value.slice(0, 10);
    }

    if (name === 'aadharNo') {
      // Allow only numbers, restrict to 12 digits, and format as XXXX XXXX XXXX
      value = value.replace(/\D/g, '');
      if (value.length > 12) value = value.slice(0, 12);
      if (value.length > 0) {
        value = value.match(/.{1,4}/g).join(' ');
      }
    }

    if (name === 'income') {
      value = value.replace(/\D/g, '');
    }

    if (name === 'age') {
      const ageVal = parseInt(value, 10);
      if (ageVal === 0) {
        setFormData(prev => ({
          ...prev,
          age: value,
          patientPrefix: 'B/o',
          patientName: prev.relativeName ? 'BABY OF ' + prev.relativeName.toUpperCase() : prev.patientName
        }));
        setFormErrors(newErrors);
        return;
      } else if (value !== '') {
        setFormData(prev => ({
          ...prev,
          age: value,
          patientPrefix: prev.patientPrefix === 'B/o' ? '' : prev.patientPrefix,
          patientName: prev.patientName.startsWith('BABY OF ') ? '' : prev.patientName
        }));
        setFormErrors(newErrors);
        return;
      }
    }

    if (['patientName', 'relativeName', 'occupationManual'].includes(name)) {
      value = value.toUpperCase();
    }

    if (name === 'patientId') {
      value = value.replace(/[^\d-]/g, ''); // Allow only digits and hyphens
      value = value.replace(/-+/g, '-'); // Prevent consecutive hyphens
      if (value.length > 4 && !value.includes('-')) {
        value = value.slice(0, 4) + '-' + value.slice(4);
      }
    }

    setFormData(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'state' ? { district: '' } : {})
    }));
    
    setFormErrors(newErrors);
  };

  const handleGenderChange = (e) => {
    handleChange(e);
    setTimeout(() => {
      const ageVal = parseInt(formData.age, 10);
      if (ageVal === 0) {
        if (fieldRefs.motherIpNo.current) {
          fieldRefs.motherIpNo.current.focus();
        }
      } else {
        if (fieldRefs.relationPrefix.current) {
          fieldRefs.relationPrefix.current.focus();
        }
      }
    }, 50);
  };

  const isGenderMismatch = isNewborn ? (babyGender === '' || confirmGender === '' || babyGender !== confirmGender) : false;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    if (manualPatientId) {
      if (!formData.patientId || !formData.patientId.trim()) {
        setError("IP Number கட்டாயம் உள்ளிட வேண்டும்.");
        setIsSubmitting(false);
        return;
      }
      if (formData.patientId.toLowerCase().includes('example')) {
        setError("Invalid IP Number: Example placeholder is not allowed.");
        setIsSubmitting(false);
        return;
      }
    }

    try {
      // Perform custom validation
      const errors = {};
      let requiredFields = [];

      if (isNewborn) {
        requiredFields = ['patientName', 'wardName', 'street', 'village', 'taluk', 'district', 'state', 'income', 'caseType'];
        if (formData.caseType === 'MLC') requiredFields.push('arNo');

        if (!motherIpNo) {
          errors.motherIpNo = "Mother's IP No is required";
        }
        if (!babyGender) {
          errors.babyGender = "Baby Gender is required";
        }
        if (!confirmGender) {
          errors.confirmGender = "Confirm Gender is required";
        }
        if (babyGender && confirmGender && babyGender !== confirmGender) {
          errors.confirmGender = "Genders do not match";
        }
      } else {
        requiredFields = ['patientName', 'age', 'gender', 'income', 'caseType', 'wardName', 'relationPrefix', 'relativeName', 'street', 'village', 'taluk', 'district', 'state'];
        if (formData.caseType === 'MLC') requiredFields.push('arNo');
      }

      requiredFields.forEach(field => {
        if (!formData[field]) {
          const formattedField = field.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
          errors[field] = `${formattedField} is required`;
        }
      });

      if (formData.aadharNo && formData.aadharNo.replace(/\s/g, '').length !== 12) {
        errors.aadharNo = 'Aadhar number must be exactly 12 digits';
      }

      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        setIsSubmitting(false);
        return;
      }

      // Validate IP Number: 1–17035 are permanently blocked! Valid series begins at 17036.
      const candidateIp = manualPatientId ? formData.patientId : predictedNextId;
      if (candidateIp) {
        let numericIp = -1;
        const clean = String(candidateIp).trim();
        if (clean.includes('-')) {
          const parts = clean.split('-');
          numericIp = parseInt(parts[parts.length - 1].replace(/\D/g, ''), 10);
        } else {
          numericIp = parseInt(clean.replace(/\D/g, ''), 10);
        }
        if (!isNaN(numericIp) && numericIp > 0 && numericIp < 17036) {
          alert("Invalid IP Number: IP Numbers 1–17035 are permanently blocked. Valid IP Number series starts from 17036.");
          setIsSubmitting(false);
          return;
        }
      }

      setFormErrors({});

      const payload = {
        ...formData,
        patientName: formData.patientPrefix ? `${formData.patientPrefix} ${formData.patientName}`.trim() : formData.patientName,
        aadharNo: formData.aadharNo && formData.aadharNo.trim() ? formData.aadharNo.trim() : null,
        admissionDate: manualAdmissionDate ? formData.admissionDate : getCurrentDate(),
        admissionTime: manualAdmissionDate ? formData.admissionTime : getCurrentTime(),
        patientId: manualPatientId ? formData.patientId : predictedNextId,
        motherName: formData.relativeName ? `${formData.relationPrefix} ${formData.relativeName}`.trim() : '',
        occupation: formData.occupation || 'COOLI',
        address: `${formData.street}, ${formData.village}, ${formData.taluk}, ${formData.district}, ${formData.state}`,
        
        isNewborn: isNewborn,
        motherIpNo: isNewborn ? motherIpNo : null,
        dateOfBirth: isNewborn ? dateOfBirth : null,
        timeOfBirth: isNewborn ? timeOfBirth : null,
        birthWeight: isNewborn ? birthWeight : null,
        babyLength: isNewborn ? babyLength : null,
        headCircumference: isNewborn ? headCircumference : null,
        deliveryType: isNewborn ? deliveryType : null,
        placeOfBirth: isNewborn ? placeOfBirth : null,
        gender: isNewborn ? babyGender : formData.gender
      };

      let response;
      const username = localStorage.getItem('username') || sessionStorage.getItem('username') || 'admin';
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      const authHeaders = {
        'Content-Type': 'application/json',
        'username': username
      };
      if (token) {
        authHeaders['Authorization'] = `Bearer ${token}`;
      }

      if (isReadmissionMode) {
        // 1. Reactivate the patient first via bulk-undo-discharge (safely auto-discovers table)
        const undoRes = await fetch(`${API_BASE_URL}/api/patients/bulk-undo-discharge`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ patientIds: [payload.patientId] })
        });
        
        if (!undoRes.ok) {
          throw new Error("Re-admission reactivation failed. / மறு அனுமதி செயல்படுத்தல் தோல்வியடைந்தது.");
        }

        const undoResult = await undoRes.json();
        if (undoResult[payload.patientId] !== "SUCCESS") {
          throw new Error(undoResult[payload.patientId] || "Re-admission failed.");
        }

        // 2. Perform PUT request to save any modifications (especially Admission Date & Time, Ward, etc.)
        response = await fetch(`${API_BASE_URL}/api/patients/id/${payload.patientId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify(payload)
        });
      } else {
        // Standard New Admission
        response = await fetch(`${API_BASE_URL}/api/patients/admit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        const savedPatient = await response.json();
        setIsSubmitting(false);
        setSubmittedData(savedPatient);
        if (printImmediately) {
          setViewMode('PRINT');
          setTimeout(() => {
            handlePrint();
            setPrintImmediately(false);
          }, 450);
        } else {
          setViewMode('SUCCESS');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setIsSubmitting(false);
        let errMsg = 'Failed to admit patient. Make sure Aadhar number is unique and all data is correct.';
        try {
          const errData = await response.json();
          errMsg = errData.error || errMsg;
        } catch(e) {}
        setError(errMsg);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        alert("Failed to admit patient! " + errMsg);
      }
    } catch (err) {
      setIsSubmitting(false);
      setError('Could not connect to the server. Is the backend running?');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      console.error(err);
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-admission-active');
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.body.classList.remove('printing-admission-active');
        }, 600);
      }, 150);
    });
  };

  const handleNewAdmission = () => {
    setIsReadmissionMode(false);
    setOldIpInput('');
    setFormData({
      patientPrefix: '', patientName: '', opNo: '', age: '', motherName: '', relationPrefix: '', relativeName: '', patientId: '',
      admissionDate: getCurrentDate(), admissionTime: getCurrentTime(), wardName: '', mobileNo: '', aadharNo: '',
      occupation: 'COOLI', occupationCategory: '', occupationType: '', occupationManual: '', income: '', street: '', village: '',
      taluk: 'Virudhachalam', district: 'Cuddalore', state: 'Tamil Nadu', caseType: '', arNo: '', gender: ''
    });
    setMotherIpNo('');
    setMotherIpError('');
    setManualPatientId(false);
    setManualAdmissionDate(false);
    setManualOccupationEdit(false);
    setManualAddressEdit(false);
    setEnableAllFields(true);
    setSequentialLock(false);
    const storedPermission = sessionStorage.getItem('patientIdEditEnabled');
    setPatientIdEditAllowed(true);
    setSubmittedData(null);
    fetchNextId(); // Refresh the ID for the new form
    setViewMode('FORM');
  };

  const handleUndoAdmission = async () => {
    if (!submittedData?.patientId) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/patients/${submittedData.patientId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Keep formData as is, so it is pre-filled when returning to the form
        setSubmittedData(null);
        setViewMode('FORM');
      } else {
        console.error("Failed to undo admission.");
      }
    } catch (err) {
      console.error("Error connecting to server to undo admission.");
    }
  };

  const getActiveReportFilteredData = () => {
    return activePatients.filter(isPatientInActiveList).filter(p => {
      let match = true;
      if (activeReportWard && p.wardName !== activeReportWard) match = false;
      
      if (p.admissionDate) {
        if (activeReportDateFrom && p.admissionDate < activeReportDateFrom) match = false;
        if (activeReportDateTo && p.admissionDate > activeReportDateTo) match = false;
      }
      return match;
    });
  };

  const getActiveReportStats = () => {
    const data = getActiveReportFilteredData();
    let maleCount = 0;
    let femaleCount = 0;
    let maleChildCount = 0;
    let femaleChildCount = 0;

    data.forEach(p => {
      const ageNum = parseInt(p.age) || 0;
      const isChild = p.isNewborn || (ageNum <= 12 && (p.ageUnit === 'Years' || !p.ageUnit));
      const gender = (p.isNewborn ? p.babyGender : p.gender) || p.gender || '';
      const upperGender = gender.toUpperCase();
      
      if (isChild) {
        if (upperGender === 'MALE' || upperGender === 'MALE CHILD') maleChildCount++;
        else if (upperGender === 'FEMALE' || upperGender === 'FEMALE CHILD') femaleChildCount++;
      } else {
        if (upperGender === 'MALE') maleCount++;
        else if (upperGender === 'FEMALE') femaleCount++;
      }
    });

    return { maleCount, femaleCount, maleChildCount, femaleChildCount, total: data.length };
  };

  const getTemporaryActiveStats = () => {
    let maleCount = 0;
    let femaleCount = 0;
    let maleChildCount = 0;
    let femaleChildCount = 0;

    filteredTemporaryActivePatients.forEach(p => {
      const ageNum = parseInt(p.age) || 0;
      const isChild = p.isNewborn || (ageNum <= 12 && (p.ageUnit === 'Years' || !p.ageUnit));
      const gender = (p.isNewborn ? p.babyGender : p.gender) || p.gender || '';
      const upperGender = gender.toUpperCase();
      
      if (isChild) {
        if (upperGender === 'MALE' || upperGender === 'MALE CHILD') maleChildCount++;
        else if (upperGender === 'FEMALE' || upperGender === 'FEMALE CHILD') femaleChildCount++;
      } else {
        if (upperGender === 'MALE') maleCount++;
        else if (upperGender === 'FEMALE') femaleCount++;
      }
    });

    return { maleCount, femaleCount, maleChildCount, femaleChildCount, total: filteredTemporaryActivePatients.length };
  };

  const generateTemporaryActiveReportPDF = () => {
    try {
      const doc = new jsPDF();
      const list = [...sortedFilteredTemporaryActivePatients].sort((a, b) => {
        const valA = a.patientId || a.customPatientId || '';
        const valB = b.patientId || b.customPatientId || '';
        return naturalCompare(valA, valB, 'asc');
      });

      if (!list || list.length === 0) {
        alert('No temporary active patient data available to generate PDF.');
        return;
      }

      const body = list.map(p => [
        p.patientId || p.customPatientId || '—',
        (p.patientName || '—').toUpperCase(),
        p.age != null ? String(p.age) : '—',
        (p.gender || '—').toUpperCase(),
        (p.caseType || 'NON MLC').toUpperCase(),
        formatDateDDMMYYYY(p.admissionDate) || '—'
      ]);

      const rangeLabel = selectedTemporaryIpRange && selectedTemporaryIpRange.from > 0
        ? selectedTemporaryIpRange.label
        : 'All Ranges';

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 14, { align: 'center' });

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('TEMPORARY ACTIVE PATIENT RECORDS REPORT', 105, 20, { align: 'center' });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`IP Number Range: ${rangeLabel}   |   Total Patients: ${list.length}`, 105, 26, { align: 'center' });

      const autoTableOptions = {
        startY: 30,
        head: [['Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'Admission Date']],
        body: body,
        theme: 'plain',
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          fontSize: 9,
          halign: 'left',
          cellPadding: 2
        },
        bodyStyles: {
          textColor: [0, 0, 0],
          fontSize: 8.5,
          cellPadding: 2
        },
        alternateRowStyles: {
          fillColor: [250, 250, 250]
        },
        styles: {
          overflow: 'linebreak',
          lineColor: [220, 220, 220],
          lineWidth: 0.2
        },
        margin: { left: 10, right: 10 }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(autoTableOptions);
      } else if (typeof autoTable === 'function') {
        autoTable(doc, autoTableOptions);
      }

      doc.save(`Temporary_Active_Patients_${selectedTemporaryIpRange ? selectedTemporaryIpRange.from : 'all'}.pdf`);
    } catch (err) {
      console.error('Error generating Temporary Active PDF:', err);
      alert('Failed to generate PDF: ' + err.message);
    }
  };

  const downloadTemporaryActiveAsExcel = () => {
    try {
      const data = sortedFilteredTemporaryActivePatients;
      if (!data || data.length === 0) {
        alert('No temporary active patient records to export.');
        return;
      }
      const headers = [
        'Patient ID', 'Name', 'Age', 'Gender', 'Case Type', 'AR No',
        'Aadhar No', 'Mobile', 'Ward', 'Admission Date', 'Admission Time',
        'Status', 'Occupation', 'Income', 'Relation Name', 'Address'
      ];
      const rows = data.map(p => [
        p.patientId || '',
        p.patientName || '',
        p.age || '',
        p.gender || '',
        p.caseType || '',
        p.arNo || '',
        p.aadharNo || '',
        p.mobileNo || '',
        p.wardName || '',
        p.admissionDate || '',
        formatTime12Hour(p.admissionTime),
        'Temporary Active Patient',
        p.occupation || '',
        p.income || '',
        p.motherName || '',
        p.address || ''
      ]);

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Temporary Active Patients");
      const dateStr = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Temporary_Active_Patients_${dateStr}.xlsx`);
    } catch (err) {
      console.error('Error downloading Excel:', err);
      alert('Failed to export Excel: ' + err.message);
    }
  };

  const generateDischargeReportPDF = () => {
    try {
      const doc = new jsPDF();
      const list = [...sortedFilteredDischargeRecords].sort((a, b) => {
        const valA = a.dischargeNumber || a.patientId || '';
        const valB = b.dischargeNumber || b.patientId || '';
        return naturalCompare(valA, valB, 'desc');
      });

      if (!list || list.length === 0) {
        alert('No discharge records available to generate PDF.');
        return;
      }

      const body = list.map(p => [
        p.dischargeNumber || '—',
        p.customPatientId || p.patientId || '—',
        (p.patientName || '—').toUpperCase(),
        p.age != null ? String(p.age) : '—',
        (p.gender || '—').toUpperCase(),
        formatDateDDMMYYYY(p.admissionDate) || '—',
        formatDateDDMMYYYY(p.dischargeDate) || '—'
      ]);

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('GOVERNMENT HOSPITAL, VIRUDHACHALAM', 105, 14, { align: 'center' });

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('DISCHARGE RECORDS REPORT', 105, 20, { align: 'center' });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Total Discharge Records: ${list.length}`, 105, 26, { align: 'center' });

      const autoTableOptions = {
        startY: 30,
        head: [['Discharge No', 'Patient ID', 'Name', 'Age', 'Gender', 'Admission Date', 'Discharge Date']],
        body: body,
        theme: 'plain',
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          fontSize: 9,
          halign: 'left',
          cellPadding: 2
        },
        bodyStyles: {
          textColor: [0, 0, 0],
          fontSize: 8.5,
          cellPadding: 2
        },
        alternateRowStyles: {
          fillColor: [250, 250, 250]
        },
        styles: {
          overflow: 'linebreak',
          lineColor: [220, 220, 220],
          lineWidth: 0.2
        },
        margin: { left: 10, right: 10 }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(autoTableOptions);
      } else if (typeof autoTable === 'function') {
        autoTable(doc, autoTableOptions);
      }

      doc.save(`Discharge_Records_Report_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error('Error generating Discharge PDF:', err);
      alert('Failed to generate PDF: ' + err.message);
    }
  };

    const generateActiveReportPDF = () => {
    try {
      const doc = new jsPDF();
      const activeData = getActiveReportFilteredData() || [];
      
      if (!activeData || activeData.length === 0) {
        alert('No active patient data found for the selected filter period to generate PDF.');
        return;
      }

      // Group by ward
      const wardStats = {};
      let totalMale = 0, totalFemale = 0, totalMaleChild = 0, totalFemaleChild = 0, grandTotal = 0;

      activeData.forEach(p => {
        const wardName = p.wardName || 'Unknown Ward';
        if (!wardStats[wardName]) {
          wardStats[wardName] = { male: 0, female: 0, maleChild: 0, femaleChild: 0, total: 0 };
        }

        const ageNum = parseInt(p.age) || 0;
        const isChild = p.isNewborn || (ageNum <= 12 && (p.ageUnit === 'Years' || !p.ageUnit));
        const gender = (p.isNewborn ? p.babyGender : p.gender) || p.gender || '';
        const upperGender = gender.toUpperCase();

        if (isChild) {
          if (upperGender === 'MALE' || upperGender === 'MALE CHILD') {
            wardStats[wardName].maleChild++;
            totalMaleChild++;
          } else if (upperGender === 'FEMALE' || upperGender === 'FEMALE CHILD') {
            wardStats[wardName].femaleChild++;
            totalFemaleChild++;
          }
        } else {
          if (upperGender === 'MALE') {
            wardStats[wardName].male++;
            totalMale++;
          } else if (upperGender === 'FEMALE') {
            wardStats[wardName].female++;
            totalFemale++;
          }
        }
        wardStats[wardName].total++;
        grandTotal++;
      });

      const bodyData = Object.keys(wardStats).map((ward, index) => [
        index + 1,
        ward,
        wardStats[ward].male,
        wardStats[ward].female,
        wardStats[ward].maleChild,
        wardStats[ward].femaleChild,
        wardStats[ward].total
      ]);

      // Add Grand Total row
      bodyData.push([
        '',
        'Grand Total',
        totalMale,
        totalFemale,
        totalMaleChild,
        totalFemaleChild,
        grandTotal
      ]);

      // Add title
      doc.setFontSize(16);
      doc.text('Active Patients Summary Report', 14, 20);
      
      doc.setFontSize(11);
      let y = 30;
      if (activeReportWard) { doc.text(`Ward: ${activeReportWard}`, 14, y); y += 6; }
      if (activeReportDateFrom) { doc.text(`From: ${activeReportDateFrom}`, 14, y); y += 6; }
      if (activeReportDateTo) { doc.text(`To: ${activeReportDateTo}`, 14, y); y += 6; }
      
      const autoTableOptions = {
        startY: y + 5,
        head: [['Si.No', 'Ward Name', 'Male', 'Female', 'Male Child', 'Female Child', 'Total']],
        body: bodyData,
        theme: 'grid',
        headStyles: { fillColor: [0, 51, 102] },
        didParseCell: function (cellData) {
          // Highlight Grand Total row
          if (cellData.section === 'body' && cellData.row.index === bodyData.length - 1) {
            cellData.cell.styles.fontStyle = 'bold';
            cellData.cell.styles.fillColor = [240, 240, 240];
          }
        }
      };

      if (typeof doc.autoTable === 'function') {
        doc.autoTable(autoTableOptions);
      } else if (typeof autoTable === 'function') {
        autoTable(doc, autoTableOptions);
      }
      
      doc.save('Active_Patients_Report.pdf');
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Failed to download PDF: ' + err.message);
    }
  };

  return (
    <div className={`dashboard-wrapper ${isPrintingRegister ? 'printing-register' : ''} ${activeTab === 'ADMISSION' && viewMode === 'FORM' ? 'admission-active' : ''}`}>

      {/* STATS DETAILS MODAL */}
      {isStatsModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'white', padding: '2rem', borderRadius: '8px', width: '90%', maxWidth: '1000px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.2rem' }}>{statsModalTitle} ({statsModalData.length})</h3>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button 
                  onClick={downloadStatsModalExcel} 
                  style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.4rem', 
                    backgroundColor: '#16a34a', 
                    color: '#ffffff', 
                    border: 'none', 
                    padding: '0.45rem 0.85rem', 
                    borderRadius: '5px', 
                    fontWeight: '700', 
                    fontSize: '0.85rem', 
                    cursor: 'pointer' 
                  }}
                  title="Excel Download"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                  <span>Excel Download</span>
                </button>
                <button 
                  onClick={downloadStatsModalPDF} 
                  style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.4rem', 
                    backgroundColor: '#2563eb', 
                    color: '#ffffff', 
                    border: 'none', 
                    padding: '0.45rem 0.85rem', 
                    borderRadius: '5px', 
                    fontWeight: '700', 
                    fontSize: '0.85rem', 
                    cursor: 'pointer' 
                  }}
                  title="PDF Download"
                >
                  📄 PDF Download
                </button>
                <button onClick={() => setIsStatsModalOpen(false)} style={{ background: '#ef4444', color: 'white', border: 'none', padding: '0.45rem 1rem', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Close</button>
              </div>
            </div>
            
            {statsModalLoading ? (
              <p>Loading...</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ padding: '0.75rem', border: '1px solid #e2e8f0', width: '60px', textAlign: 'center' }}>Sl.No</th>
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
                      <td style={{ padding: '0.75rem', border: '1px solid #e2e8f0', textAlign: 'center', fontWeight: '600', color: '#64748b' }}>
                        {statsModalData.length - idx}
                      </td>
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

      {/* Hamburger button - always visible */}
      <button
        className="hamburger-btn"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        aria-label="Toggle navigation"
      >
        {isSidebarOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Dark overlay - closes sidebar when clicked */}
      <div
        className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h2>Admin Dashboard</h2>
        </div>
        <nav className="sidebar-nav">


          {/* Section: PATIENT MANAGEMENT */}
          <div className="sidebar-section-title">PATIENT MANAGEMENT</div>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'ADMISSION' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('ADMISSION'); setIsSidebarOpen(false); }}
          >
            <UserPlus size={20} /> New Admission
          </a>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'ACTIVE_PATIENTS' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('ACTIVE_PATIENTS'); setIsSidebarOpen(false); }}
          >
            <BedDouble size={20} /> Active Patients
          </a>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'TEMPORARY_ACTIVE_PATIENTS' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('TEMPORARY_ACTIVE_PATIENTS'); setIsSidebarOpen(false); }}
          >
            <Clock size={20} /> Temporary Active Patients
          </a>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'RECORDS' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('RECORDS'); setIsSidebarOpen(false); }}
          >
            <FolderHeart size={20} /> Patient Records
          </a>
          <Link 
            to="/discharge" 
            className="nav-item" 
            onClick={() => setIsSidebarOpen(false)}
          >
            <DoorOpen size={20} /> Discharge Entry
          </Link>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'DISCHARGE_RECORDS' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('DISCHARGE_RECORDS'); setIsSidebarOpen(false); }}
          >
            <ClipboardCheck size={20} /> Discharge Records
          </a>

          {/* Section: SERVICES */}
          <div className="sidebar-section-title">SERVICES</div>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'DIET_LIST' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('DIET_LIST'); setIsSidebarOpen(false); }}
          >
            <UtensilsCrossed size={20} /> Hospital Diet
          </a>

          {/* Section: RECORDS */}
          <div className="sidebar-section-title">RECORDS</div>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'RECORD_ISSUE_RECEIPT_REGISTER' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('RECORD_ISSUE_RECEIPT_REGISTER'); setIsSidebarOpen(false); }}
          >
            <ClipboardList size={20} /> Record Issue Register
          </a>
          
          {/* Medical Records Store Room */}
          <div className="nav-item-group">
            <a 
              href="#" 
              className={`nav-item ${activeTab === 'DESTINATION_RECORDS' ? 'active' : ''}`} 
              onClick={(e) => { e.preventDefault(); setIsDestinationDropdownOpen(!isDestinationDropdownOpen); }}
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Archive size={20} /> Medical Records Store Room
              </div>
              {isDestinationDropdownOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </a>
            {isDestinationDropdownOpen && (
              <div className="nav-dropdown" style={{ paddingLeft: '2.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                {['mlc_discharge', 'death_discharge', 'maternity_block_discharge', 'insurance_block_discharge', 'general_side_discharge', 'x6', 'x7'].map(table => (
                  <a 
                    key={table} 
                    href="#" 
                    className={`nav-item ${activeTab === 'DESTINATION_RECORDS' && selectedDestinationTable === table ? 'active' : ''}`} 
                    style={{ padding: '0.5rem', fontSize: '0.85rem' }} 
                    onClick={(e) => { e.preventDefault(); setSelectedDestinationTable(table); setActiveTab('DESTINATION_RECORDS'); setIsSidebarOpen(false); }}
                  >
                    • {table.replace(/_/g, ' ')}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Section: ANALYTICS */}
          <div className="sidebar-section-title">ANALYTICS</div>
          {/* Report Centre */}
          <div className="nav-item-group">
            <a 
              href="#" 
              className={`nav-item ${['ADMISSION_REPORT', 'DIET_REPORT', 'DISCHARGE_REPORT'].includes(activeTab) ? 'active' : ''}`} 
              onClick={(e) => { e.preventDefault(); setIsReportDropdownOpen(!isReportDropdownOpen); }}
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <BarChart3 size={20} /> Report Centre
              </div>
              {isReportDropdownOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </a>
            {isReportDropdownOpen && (
              <div className="nav-dropdown" style={{ paddingLeft: '2.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                <a 
                  href="#" 
                  className={`nav-item ${activeTab === 'ADMISSION_REPORT' ? 'active' : ''}`} 
                  style={{ padding: '0.5rem', fontSize: '0.85rem' }} 
                  onClick={(e) => { e.preventDefault(); setActiveTab('ADMISSION_REPORT'); setIsSidebarOpen(false); }}
                >
                  • Admission Report
                </a>
                <a 
                  href="#" 
                  className={`nav-item ${activeTab === 'DIET_REPORT' ? 'active' : ''}`} 
                  style={{ padding: '0.5rem', fontSize: '0.85rem' }} 
                  onClick={(e) => { e.preventDefault(); setActiveTab('DIET_REPORT'); setIsSidebarOpen(false); }}
                >
                  • Diet Report
                </a>
                <a 
                  href="#" 
                  className={`nav-item ${activeTab === 'DISCHARGE_REPORT' ? 'active' : ''}`} 
                  style={{ padding: '0.5rem', fontSize: '0.85rem' }} 
                  onClick={(e) => { e.preventDefault(); setActiveTab('DISCHARGE_REPORT'); setIsSidebarOpen(false); }}
                >
                  • Discharge Report
                </a>
              </div>
            )}
          </div>

          {/* Section: SYSTEM */}
          <div className="sidebar-section-title">SYSTEM</div>
          <a 
            href="#" 
            className={`nav-item ${activeTab === 'SETTINGS' ? 'active' : ''}`} 
            onClick={(e) => { e.preventDefault(); setActiveTab('SETTINGS'); setIsSidebarOpen(false); }}
          >
            <Settings size={20} /> Settings
          </a>
        </nav>
        <div className="sidebar-footer">
          <button 
            type="button" 
            onClick={() => { localStorage.clear(); sessionStorage.clear(); navigate('/'); }} 
            className="nav-item text-danger" 
            style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            <Power size={20} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`main-content ${isSidebarOpen ? 'sidebar-open' : ''} ${activeTab === 'ADMISSION' ? 'main-content-admission-override' : ''} ${activeTab === 'ADMISSION' && viewMode === 'FORM' ? 'admission-active' : ''}`}>
        <header className="content-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: (activeTab === 'ADMISSION' || activeTab === 'ACTIVE_PATIENTS') ? '0.35rem' : '2rem' }}>
          <div style={{ flexGrow: 1 }}>
            {activeTab === 'ADMISSION' ? null : activeTab === 'DASHBOARD' ? (
              <div>
                <h1>Dashboard Overview</h1>
                <p className="subtitle">Real-time statistics, active patient metrics, and quick operations.</p>
              </div>
            ) : activeTab === 'SETTINGS' ? (
              <div>
                <h1>System Settings</h1>
                <p className="subtitle">Configure hospital application options, system info, and preferences.</p>
              </div>
            ) : activeTab === 'DISCHARGE_RECORDS' ? (
            <div>
              <h1>Discharge Records</h1>
              <p className="subtitle">View all discharged patient entries.</p>
            </div>
          ) : activeTab === 'RECORD_ISSUE_RECEIPT_REGISTER' ? (
            <div>
              <h1>RECORD ISSUE AND RECEIPT REGISTER</h1>
              <p className="subtitle">Medical Records Store Room — track and manage Case Sheet issues and receptions.</p>
            </div>
          ) : activeTab === 'DESTINATION_RECORDS' ? (
            <div>
              <h1 style={{ textTransform: 'capitalize' }}>{selectedDestinationTable.replace(/_/g, ' ')} Records</h1>
              <p className="subtitle">View all entries in the {selectedDestinationTable.replace(/_/g, ' ')} table.</p>
            </div>
          ) : activeTab === 'ADMISSION_REPORT' ? (
            <div>
              <h1>Admission Report</h1>
              <p className="subtitle">View admission statistics and reports.</p>
            </div>
          ) : activeTab === 'BED_OCCUPANCY' ? (
            <div>
              <h1>Bed Occupancy</h1>
              <p className="subtitle">View current bed occupancy details.</p>
            </div>
          ) : activeTab === 'DIET_REPORT' ? (
            <div>
              <h1>Diet Report</h1>
              <p className="subtitle">View patient diet reports.</p>
            </div>
          ) : activeTab === 'DISCHARGE_REPORT' ? (
            <div>
              <h1>Discharge Report</h1>
              <p className="subtitle">View discharge statistics and reports.</p>
            </div>
          ) : activeTab === 'DIET_LIST' ? (
            <div>
              <h1>Hospital Diet</h1>
              <p className="subtitle">Track and manage patient diet preferences and kitchen calculations.</p>
            </div>
          ) : activeTab === 'ACTIVE_PATIENTS' ? (
            <div>
              <h1 style={{ margin: '0 0 2px 0', fontSize: '1.35rem', lineHeight: '1.2' }}>Active Patients</h1>
              <p className="subtitle" style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>Currently admitted patients — live view from the patients table.</p>
            </div>
          ) : activeTab === 'TEMPORARY_ACTIVE_PATIENTS' ? (
            <div>
              <h1>Temporary Active Patients</h1>
              <p className="subtitle">Search and view temporary active patients — review or move to Active Patients.</p>
            </div>
          ) : (
            <div>
              <h1>Patient Records</h1>
              <p className="subtitle">View and search through all admitted patients.</p>
            </div>
          )}
          </div>
          
          <div style={{ display: 'flex', gap: '0.75rem', marginLeft: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {(activeTab === 'TEMPORARY_ACTIVE_PATIENTS' || activeTab === 'RECORDS' || activeTab === 'DISCHARGE_RECORDS') && (
              <div className="no-print" style={{ marginTop: '0.5rem' }}>
                <button 
                  type="button"
                  className="btn"
                  onClick={() => handleOpenDuplicateSearch(activeTab)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    backgroundColor: '#4f46e5',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.6rem 1.1rem',
                    fontWeight: '600',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(79, 70, 229, 0.25)'
                  }}
                  title="Search Duplicate Records across 27 fields"
                >
                  <Copy size={17} />
                  <span>Duplicate Search</span>
                </button>
              </div>
            )}
            
              
              {activeTab === 'DISCHARGE_RECORDS' && (
              <div className="no-print" style={{ marginTop: '0.5rem' }}>
                <button 
                  className="btn btn-outline" 
                  onClick={() => setShowRegisterPrintModal(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #10b981', color: '#10b981', padding: '0.6rem 1rem' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                  Print Register
                </button>
              </div>
            )}
          </div>
        </header>
        {activeTab === 'ADMISSION' && <RunningTicker />}
        {showRegisterPrintModal && (
          <div className="modal-overlay no-print" style={{ zIndex: 300, backgroundColor: 'rgba(0, 0, 0, 0.7)' }}>
            <div className="modal-content" style={{ maxWidth: '600px', width: '90%', backgroundColor: '#1E293B', color: '#FFFFFF', border: 'none', padding: 0, overflow: 'hidden' }}>
              <style>{`
                .dark-modal-cancel-btn {
                  background-color: #DC2626 !important;
                  color: #FFFFFF !important;
                  border: none !important;
                  padding: 0.75rem 1.5rem !important;
                  border-radius: 6px !important;
                  font-weight: 600 !important;
                  cursor: pointer !important;
                  display: inline-flex !important;
                  align-items: center !important;
                  gap: 0.5rem !important;
                  transition: background-color 0.2s !important;
                  font-size: 0.95rem !important;
                }
                .dark-modal-cancel-btn:hover {
                  background-color: #B91C1C !important;
                }
                .dark-modal-print-btn {
                  background-color: #2563EB !important;
                  color: #FFFFFF !important;
                  border: none !important;
                  padding: 0.75rem 1.5rem !important;
                  border-radius: 6px !important;
                  font-weight: 600 !important;
                  cursor: pointer !important;
                  display: inline-flex !important;
                  align-items: center !important;
                  gap: 0.5rem !important;
                  transition: background-color 0.2s !important;
                  font-size: 0.95rem !important;
                }
                .dark-modal-print-btn:hover {
                  background-color: #1D4ED8 !important;
                }
                .dark-modal-print-btn:disabled {
                  opacity: 0.5 !important;
                  cursor: not-allowed !important;
                }
              `}</style>
              <div className="modal-header" style={{ backgroundColor: '#0F172A', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155' }}>
                <h2 style={{ color: '#FFFFFF', margin: 0, fontSize: '1.25rem', fontWeight: '600' }}>Print Discharge Record Register</h2>
                <button className="close-btn" onClick={() => setShowRegisterPrintModal(false)} style={{ color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body" style={{ backgroundColor: '#334155', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ backgroundColor: '#475569', padding: '1.25rem', borderRadius: '6px', border: '1px solid #64748b', color: '#FFFFFF' }}>
                  <h4 style={{ margin: '0 0 0.75rem 0', color: '#FFFFFF', fontSize: '1rem', borderBottom: '1px solid #64748b', paddingBottom: '0.5rem', fontWeight: '600' }}>Active Filters</h4>
                  <ul style={{ margin: 0, paddingLeft: '1.25rem', color: '#FFFFFF', fontSize: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', listStyleType: 'disc' }}>
                    {!(appliedDischargeFilters.dateFrom || appliedDischargeFilters.dateTo || appliedDischargeFilters.dischargeNo || appliedDischargeFilters.patientId || appliedDischargeFilters.name) ? (
                      <li>No filters applied (All records will be printed)</li>
                    ) : (
                      <>
                        {appliedDischargeFilters.dateFrom && <li>Discharge Date From : {formatDateDDMMYYYY(appliedDischargeFilters.dateFrom)}</li>}
                        {appliedDischargeFilters.dateTo && <li>Discharge Date To : {formatDateDDMMYYYY(appliedDischargeFilters.dateTo)}</li>}
                        {appliedDischargeFilters.dischargeNo && <li>Discharge Number : {appliedDischargeFilters.dischargeNo}</li>}
                        {appliedDischargeFilters.patientId && <li>Patient ID : {appliedDischargeFilters.patientId}</li>}
                        {appliedDischargeFilters.name && <li>Name & Relation Name : {appliedDischargeFilters.name}</li>}
                      </>
                    )}
                  </ul>
                </div>

                <div style={{ backgroundColor: '#14532D', padding: '1rem 1.25rem', borderRadius: '6px', border: '1px solid #166534', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFFFFF', fontWeight: 'bold' }}>
                  <span style={{ fontSize: '1rem' }}>Total Records to Print :</span>
                  <span style={{ fontSize: '1.25rem' }}>{getFilteredRegisterRecords().length}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="dark-modal-cancel-btn"
                    onClick={() => setShowRegisterPrintModal(false)}
                  >
                    ✖ Cancel
                  </button>
                  <button
                    type="button"
                    className="dark-modal-print-btn"
                    
                    onClick={() => {
                      setShowRegisterPrintModal(false);
                      document.body.classList.add('printing-register-active');
                      setIsPrintingRegister(true);
                      setTimeout(() => {
                        window.print();
                        setIsPrintingRegister(false);
                        document.body.classList.remove('printing-register-active');
                      }, 150);
                    }}
                  >
                    🖨 Print Register (A4 Portrait)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showPrintPrompt && (
          <div className="modal-overlay no-print" style={{ zIndex: 300, backgroundColor: 'rgba(0, 0, 0, 0.7)' }}>
            <div className="modal-content" style={{ maxWidth: '450px', width: '90%', backgroundColor: '#1E293B', color: '#FFFFFF', border: 'none', padding: 0, overflow: 'hidden' }}>
              <style>{`
                .dark-modal-cancel-btn {
                  background-color: #DC2626 !important;
                  color: #FFFFFF !important;
                  border: none !important;
                  padding: 0.75rem 1.5rem !important;
                  border-radius: 6px !important;
                  font-weight: 600 !important;
                  cursor: pointer !important;
                  display: inline-flex !important;
                  align-items: center !important;
                  gap: 0.5rem !important;
                  transition: background-color 0.2s !important;
                  font-size: 0.95rem !important;
                }
                .dark-modal-cancel-btn:hover {
                  background-color: #B91C1C !important;
                }
                .dark-modal-print-btn {
                  background-color: #2563EB !important;
                  color: #FFFFFF !important;
                  border: none !important;
                  padding: 0.75rem 1.5rem !important;
                  border-radius: 6px !important;
                  font-weight: 600 !important;
                  cursor: pointer !important;
                  display: inline-flex !important;
                  align-items: center !important;
                  gap: 0.5rem !important;
                  transition: background-color 0.2s !important;
                  font-size: 0.95rem !important;
                }
                .dark-modal-print-btn:hover {
                  background-color: #1D4ED8 !important;
                }
                .dark-modal-print-btn:disabled {
                  opacity: 0.5 !important;
                  cursor: not-allowed !important;
                }
              `}</style>
              <div className="modal-header" style={{ backgroundColor: '#0F172A', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155' }}>
                <h2 style={{ color: '#FFFFFF', margin: 0, fontSize: '1.25rem', fontWeight: '600' }}>Print Admission Record</h2>
                <button className="close-btn" onClick={() => { setShowPrintPrompt(false); setPrintError(''); setPrintPatientId(''); setPrintPatientNumber(''); }} style={{ color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body" style={{ backgroundColor: '#334155', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <form onSubmit={handleFetchAndPrint} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', margin: 0 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ color: '#cbd5e1', fontWeight: '600', marginBottom: '0.5rem', display: 'block' }}>Enter Patient ID</label>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #475569', borderRadius: '6px', backgroundColor: '#1E293B', overflow: 'hidden', height: '44px' }}>
                      <span style={{ padding: '0 1rem', color: '#94a3b8', fontWeight: '600', backgroundColor: '#0F172A', borderRight: '1px solid #475569', height: '100%', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                        {new Date().getFullYear()}-
                      </span>
                      <input
                        type="number"
                        min="1"
                        style={{ flexGrow: 1, padding: '0 0.75rem', border: 'none', background: 'transparent', height: '100%', outline: 'none', fontSize: '1.1rem', color: '#FFFFFF' }}
                        value={printPatientNumber}
                        onChange={(e) => setPrintPatientNumber(e.target.value)}
                        placeholder="e.g., 7"
                        required
                        autoFocus
                      />
                    </div>
                  </div>
                  
                  {printError && (
                    <div style={{ color: '#fca5a5', fontSize: '0.9rem', backgroundColor: 'rgba(220, 38, 38, 0.15)', padding: '0.75rem', borderRadius: '6px', border: '1px solid rgba(220, 38, 38, 0.3)' }}>
                      ⚠️ {printError}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.25rem' }}>
                    <button type="button" className="dark-modal-cancel-btn" onClick={() => { setShowPrintPrompt(false); setPrintError(''); setPrintPatientId(''); setPrintPatientNumber(''); }}>
                      ✖ Cancel
                    </button>
                    <button type="submit" className="dark-modal-print-btn" >
                      🖨 {isFetchingPrint ? 'Fetching...' : 'Fetch & Print'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {showOfficerAuthModal && (
          <div className="modal-overlay no-print" style={{ zIndex: 400, backgroundColor: 'rgba(0, 0, 0, 0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="modal-content" style={{ maxWidth: '420px', width: '92%', backgroundColor: '#1E293B', color: '#FFFFFF', border: 'none', padding: 0, borderRadius: '8px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
              <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0F172A', padding: '1rem 1.5rem', borderBottom: '1px solid #334155' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600', color: '#FFFFFF' }}>
                  {officerAuthStep === 1 ? 'Higher Officer Authorization' : 'Higher Officer OTP Verification'}
                </h3>
                <button 
                  className="close-btn" 
                  onClick={() => { setShowOfficerAuthModal(false); setOfficerAuthError(''); setOfficerAuthStep(1); setOfficerOtp(''); }} 
                  style={{ color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="modal-body" style={{ backgroundColor: '#334155', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {officerAuthPromptMessage && (
                  <div style={{ color: '#FCD34D', fontSize: '0.85rem', fontWeight: '500', padding: '0.6rem 0.8rem', backgroundColor: 'rgba(245, 158, 11, 0.15)', borderRadius: '6px', border: '1px solid rgba(245, 158, 11, 0.35)', lineHeight: '1.4' }}>
                    {officerAuthPromptMessage}
                  </div>
                )}
                {officerAuthError && (
                  <div style={{ color: '#F87171', fontSize: '0.85rem', fontWeight: '500', padding: '0.6rem 0.8rem', backgroundColor: 'rgba(239, 68, 68, 0.15)', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                    ⚠️ {officerAuthError}
                  </div>
                )}
                {officerAuthSuccessMsg && (
                  <div style={{ color: '#34D399', fontSize: '0.85rem', fontWeight: '500', padding: '0.6rem 0.8rem', backgroundColor: 'rgba(16, 185, 129, 0.15)', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                    ✅ {officerAuthSuccessMsg}
                  </div>
                )}

                {officerAuthStep === 1 ? (
                  <form onSubmit={handleOfficerAuthStep1} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', margin: 0 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ color: '#cbd5e1', fontWeight: '600', marginBottom: '0.25rem', display: 'block', fontSize: '0.85rem' }}>Officer Login ID (Email)</label>
                      <input
                        type="email"
                        required
                        value={officerEmail}
                        onChange={(e) => setOfficerEmail(e.target.value)}
                        placeholder="officer@example.com"
                        style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #475569', backgroundColor: '#1E293B', color: '#FFFFFF', outline: 'none' }}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ color: '#cbd5e1', fontWeight: '600', marginBottom: '0.25rem', display: 'block', fontSize: '0.85rem' }}>Password</label>
                      <input
                        type="password"
                        required
                        value={officerPassword}
                        onChange={(e) => setOfficerPassword(e.target.value)}
                        placeholder="••••••••"
                        style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid #475569', backgroundColor: '#1E293B', color: '#FFFFFF', outline: 'none' }}
                      />
                    </div>
                    <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                      <button 
                        type="button" 
                        onClick={() => { setShowOfficerAuthModal(false); setOfficerAuthError(''); }}
                        style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #475569', backgroundColor: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontWeight: '500' }}
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit" 
                        disabled={isVerifyingOfficer}
                        style={{ padding: '0.5rem 1.25rem', borderRadius: '6px', border: 'none', backgroundColor: '#3B82F6', color: '#FFFFFF', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        {isVerifyingOfficer ? 'Verifying...' : 'Next: Send OTP ➜'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleOfficerAuthStep2} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', margin: 0 }}>
                    <div className="form-group" style={{ marginBottom: 0, textAlign: 'center' }}>
                      <label style={{ color: '#cbd5e1', fontWeight: '600', marginBottom: '0.5rem', display: 'block', fontSize: '0.9rem' }}>
                        Enter 4-Digit OTP (4-இலக்க ஓ.டி.பி-ஐ உள்ளிடவும்)
                      </label>
                      <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                        Sent to: <span style={{ color: '#38bdf8', fontWeight: '600' }}>{officerEmail}</span>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        required
                        maxLength={6}
                        value={officerOtp}
                        onChange={(e) => setOfficerOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="0000"
                        style={{
                          width: '210px',
                          margin: '0 auto',
                          padding: '0.6rem 0.5rem',
                          borderRadius: '8px',
                          border: '2px solid #38bdf8',
                          backgroundColor: '#0F172A',
                          color: '#FFFFFF',
                          fontSize: '1.6rem',
                          fontWeight: '700',
                          textAlign: 'center',
                          letterSpacing: '0.35em',
                          outline: 'none',
                          display: 'block'
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0 0.25rem' }}>
                      <button
                        type="button"
                        onClick={() => { setOfficerAuthStep(1); setOfficerAuthError(''); setOfficerOtp(''); }}
                        style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                      >
                        ← Change Email / Password
                      </button>
                      <button
                        type="button"
                        onClick={handleResendOfficerOtp}
                        disabled={isVerifyingOfficer}
                        style={{ background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontWeight: '500' }}
                      >
                        Resend OTP (மீண்டும் அனுப்புக)
                      </button>
                    </div>

                    <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.25rem' }}>
                      <button 
                        type="button" 
                        onClick={() => { setShowOfficerAuthModal(false); setOfficerAuthError(''); setOfficerAuthStep(1); setOfficerOtp(''); }}
                        style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #475569', backgroundColor: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontWeight: '500' }}
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit" 
                        disabled={isVerifyingOfficer || (officerOtp.trim().length !== 4 && officerOtp.trim().length !== 6)}
                        style={{
                          padding: '0.5rem 1.25rem',
                          borderRadius: '6px',
                          border: 'none',
                          backgroundColor: (officerOtp.trim().length === 4 || officerOtp.trim().length === 6) ? '#10B981' : '#475569',
                          color: '#FFFFFF',
                          cursor: (officerOtp.trim().length === 4 || officerOtp.trim().length === 6) ? 'pointer' : 'not-allowed',
                          fontWeight: '600'
                        }}
                      >
                        {isVerifyingOfficer ? 'Verifying OTP...' : 'Verify OTP & Authorize 🔓'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {showMissingIpModal && (
          <div className="modal-overlay no-print" style={{ zIndex: 600, backgroundColor: 'rgba(15, 23, 42, 0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, padding: '1rem' }}>
            <div className="modal-content" style={{ maxWidth: '820px', width: '100%', maxHeight: '90vh', backgroundColor: '#FFFFFF', color: '#1e293b', borderRadius: '12px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              
              {/* Header */}
              <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#b45309', padding: '1rem 1.5rem', color: '#FFFFFF', background: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.4rem' }}>⚠️</span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700', color: '#ffffff', letterSpacing: '0.3px' }}>
                      MISSING IP NUMBER REPORT / விடுபட்ட IP எண்கள் அறிக்கை
                    </h3>
                    <div style={{ fontSize: '0.8rem', opacity: 0.9, marginTop: '2px' }}>
                      Government Hospital Vridhachalam • Continuous IP Sequence Verification
                    </div>
                  </div>
                </div>
                <button 
                  type="button"
                  className="close-btn" 
                  onClick={() => setShowMissingIpModal(false)} 
                  style={{ color: '#ffffff', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', fontWeight: 'bold' }}
                  title="Close"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="modal-body" style={{ padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: '#f8fafc' }}>
                
                {/* 3 Summary Badges / Stat Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Valid IP Series Starts From
                    </div>
                    <div style={{ fontSize: '22px', fontWeight: '800', color: '#1d4ed8', marginTop: '4px' }}>
                      {missingIpData?.validSeriesStart || 17036}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                      (1–17035 Permanently Blocked)
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Current Highest IP No
                    </div>
                    <div style={{ fontSize: '22px', fontWeight: '800', color: '#15803d', marginTop: '4px' }}>
                      {missingIpData?.currentHighestFormatted || missingIpData?.currentHighestIpNo || '...'}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                      (Next Auto IP = Highest + 1)
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Total Missing IP Numbers
                    </div>
                    <div style={{ fontSize: '22px', fontWeight: '800', color: '#dc2626', marginTop: '4px' }}>
                      {loadingMissingIp ? '...' : (missingIpData?.totalMissingIpNumbers ?? 0)}
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px' }}>
                      (Scanned from 17036 to {missingIpData?.currentHighestIpNo || 'Highest'})
                    </div>
                  </div>
                </div>

                {/* Security and Administrative Note */}
                <div style={{ backgroundColor: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: '8px', padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <span style={{ fontSize: '1.2rem', marginTop: '1px' }}>🔒</span>
                  <div style={{ fontSize: '12px', color: '#92400e', lineHeight: '1.5' }}>
                    <strong>மிக முக்கியமான பாதுகாப்பு விதிமுறை (Security Protocol):</strong>
                    <br />
                    இந்த Missing IP Number பட்டியல் என்பது <strong>Report / Identification Purpose</strong> மட்டுமே. இந்த விடுபட்ட எண்களை புதிய நோயாளி சேர்க்கைக்கு (New Admission) மென்பொருள் <strong>ஒருபோதும் தானாக வழங்காது</strong>. அடுத்த புதிய சேர்க்கை எப்போதும் <strong>MAX + 1</strong> என்ற அடிப்படையிலேயே தொடரும்.
                  </div>
                </div>

                {/* Filter and Refresh Toolbar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', backgroundColor: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexGrow: 1, maxWidth: '380px' }}>
                    <input
                      type="text"
                      placeholder="Search missing IP number..."
                      value={missingIpFilterQuery}
                      onChange={(e) => setMissingIpFilterQuery(e.target.value)}
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                    />
                    {missingIpFilterQuery && (
                      <button
                        type="button"
                        onClick={() => setMissingIpFilterQuery('')}
                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', fontSize: '12px' }}
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => fetchMissingIpNumbers(2026)}
                      disabled={loadingMissingIp}
                      style={{ backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                    >
                      🔄 Refresh
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      style={{ backgroundColor: '#475569', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                    >
                      🖨 Print Report
                    </button>
                  </div>
                </div>

                {/* Table Content */}
                {loadingMissingIp ? (
                  <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                    <div style={{ fontSize: '1.2rem', marginBottom: '8px' }}>⏳ Loading missing IP numbers...</div>
                    <div style={{ fontSize: '12px' }}>Scanning hospital records starting from IP 17036...</div>
                  </div>
                ) : missingIpError ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: '#ef4444', backgroundColor: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca' }}>
                    ⚠️ {missingIpError}
                  </div>
                ) : (() => {
                  const rawList = missingIpData?.missingList || [];
                  const filtered = missingIpFilterQuery.trim()
                    ? rawList.filter(item => 
                        String(item.missingIpNumber).includes(missingIpFilterQuery.trim()) ||
                        String(item.formattedIpNumber).includes(missingIpFilterQuery.trim())
                      )
                    : rawList;

                  if (rawList.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '2.5rem', backgroundColor: '#f0fdf4', borderRadius: '8px', border: '1.5px solid #86efac', color: '#166534' }}>
                        <div style={{ fontSize: '2rem', marginBottom: '6px' }}>✅</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: '700' }}>
                          வாழ்த்துக்கள்! எந்த ஒரு IP எண்ணும் விடுபடவில்லை!
                        </div>
                        <div style={{ fontSize: '13px', marginTop: '6px', color: '#15803d' }}>
                          17036 முதல் {missingIpData?.currentHighestIpNo || 'Highest'} வரை அனைத்து IP எண்களும் வரிசையாக முறையாகப் பதிவு செய்யப்பட்டுள்ளன.
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#ffffff', maxHeight: '420px', overflowY: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', borderBottom: '2px solid #cbd5e1', position: 'sticky', top: 0, zIndex: 5 }}>
                            <th style={{ padding: '10px 14px', width: '60px' }}>Sl.No</th>
                            <th style={{ padding: '10px 14px', width: '150px' }}>Missing IP Number</th>
                            <th style={{ padding: '10px 14px', width: '120px' }}>தோராய தேதி (Date)</th>
                            <th style={{ padding: '10px 14px' }}>விடுபட்ட இடம் / Gap Context</th>
                            <th style={{ padding: '10px 14px', width: '110px', textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((item, idx) => (
                            <tr key={item.missingIpNumber || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafaf9' }}>
                              <td style={{ padding: '8px 14px', fontWeight: '600', color: '#64748b' }}>{item.slNo}</td>
                              <td style={{ padding: '8px 14px', fontWeight: '800', color: '#dc2626', fontSize: '14px', fontFamily: 'monospace' }}>
                                {item.formattedIpNumber}
                              </td>
                              <td style={{ padding: '8px 14px', fontWeight: '600', color: '#475569' }}>
                                {item.approximateDate || '—'}
                              </td>
                              <td style={{ padding: '8px 14px', fontWeight: '500', color: '#92400e' }}>
                                📍 {item.gapContext || '—'}
                              </td>
                              <td style={{ padding: '8px 14px', textAlign: 'center' }}>
                                <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '800', letterSpacing: '0.5px' }}>
                                  MISSING
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

              </div>

              {/* Footer */}
              <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '0.85rem 1.5rem', borderTop: '1px solid #cbd5e1' }}>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Series: 17036 – {missingIpData?.currentHighestIpNo || '...'} • Blocked: 1–17035
                </div>
                <button 
                  type="button" 
                  onClick={() => setShowMissingIpModal(false)}
                  style={{ padding: '0.5rem 1.25rem', borderRadius: '6px', border: 'none', backgroundColor: '#475569', color: '#FFFFFF', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}
                >
                  Close (மூடுக)
                </button>
              </div>

            </div>
          </div>
        )}

        {showReAdmitWizard && (() => {
          const selectedPatient = readmitMatches[selectedMatchIndex];
          const isAlreadyActive = selectedPatient && selectedPatient.status === 'ADMITTED';
          return (
            <div className="modal-overlay no-print" style={{ zIndex: 500, backgroundColor: 'rgba(15, 23, 42, 0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}>
              <div className="modal-content" style={{ maxWidth: '950px', width: '95%', backgroundColor: '#FFFFFF', color: '#1e293b', borderRadius: '12px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                
                {/* Header */}
                <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0284c7', padding: '1rem 1.5rem', color: '#FFFFFF' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UserCheck size={22} />
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '600' }}>Patient Re-Admission Wizard (மறு அனுமதி செயல்முறை)</h3>
                  </div>
                  <button 
                    className="close-btn" 
                    onClick={() => setShowReAdmitWizard(false)} 
                    style={{ color: '#E2E8F0', background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px' }}
                  >
                    ✕
                  </button>
                </div>

                {/* Progress Steps Header */}
                <div style={{ display: 'flex', justifyContent: 'space-around', background: '#F8FAFC', padding: '12px', borderBottom: '1px solid #E2E8F0', fontSize: '12px', fontWeight: 'bold' }}>
                  <div style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', background: '#0284c7', color: 'white', fontSize: '10px' }}>1</span>
                    Search
                  </div>
                  <div style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', background: '#0284c7', color: 'white', fontSize: '10px' }}>2</span>
                    Select Patient
                  </div>
                  <div style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', background: '#0284c7', color: 'white', fontSize: '10px' }}>3</span>
                    Verify Details
                  </div>
                  <div style={{ color: detailsVerified ? '#16A34A' : '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', background: detailsVerified ? '#16A34A' : '#cbd5e1', color: 'white', fontSize: '10px' }}>4</span>
                    Confirm Record
                  </div>
                  <div style={{ color: detailsVerified ? '#0284c7' : '#64748B', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', background: detailsVerified ? '#0284c7' : '#cbd5e1', color: 'white', fontSize: '10px' }}>5</span>
                    Re-Admit
                  </div>
                </div>

                {/* Wizard Body */}
                <div className="modal-body" style={{ padding: '1.5rem', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', maxHeight: '70vh' }}>
                  
                  {/* Warning Banner if already active */}
                  {isAlreadyActive && (
                    <div style={{ padding: '12px 18px', background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '8px', color: '#b91c1c', fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <X size={18} style={{ flexShrink: 0 }} />
                      <span>This patient is currently an ACTIVE patient. Reactivation/Re-admission is blocked. (இந்த நோயாளி ஏற்கனவே சிகிச்சையில் உள்ளார். மீண்டும் அனுமதிப்பது தடுக்கப்பட்டுள்ளது.)</span>
                    </div>
                  )}

                  {/* Result Navigation (Step 2) */}
                  {readmitMatches.length > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#1e40af' }}>
                        Found {readmitMatches.length} matching records. Displaying Record {selectedMatchIndex + 1} of {readmitMatches.length}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button 
                          type="button" 
                          disabled={selectedMatchIndex === 0}
                          onClick={() => setSelectedMatchIndex(0)}
                          style={{ padding: '4px 8px', fontSize: '12px', border: '1px solid #bfdbfe', background: 'white', cursor: 'pointer', borderRadius: '4px', opacity: selectedMatchIndex === 0 ? 0.5 : 1 }}
                        >
                          |&lt; First
                        </button>
                        <button 
                          type="button" 
                          disabled={selectedMatchIndex === 0}
                          onClick={() => setSelectedMatchIndex(selectedMatchIndex - 1)}
                          style={{ padding: '4px 8px', fontSize: '12px', border: '1px solid #bfdbfe', background: 'white', cursor: 'pointer', borderRadius: '4px', opacity: selectedMatchIndex === 0 ? 0.5 : 1 }}
                        >
                          &lt; Prev
                        </button>
                        <button 
                          type="button" 
                          disabled={selectedMatchIndex === readmitMatches.length - 1}
                          onClick={() => setSelectedMatchIndex(selectedMatchIndex + 1)}
                          style={{ padding: '4px 8px', fontSize: '12px', border: '1px solid #bfdbfe', background: 'white', cursor: 'pointer', borderRadius: '4px', opacity: selectedMatchIndex === readmitMatches.length - 1 ? 0.5 : 1 }}
                        >
                          Next &gt;
                        </button>
                        <button 
                          type="button" 
                          disabled={selectedMatchIndex === readmitMatches.length - 1}
                          onClick={() => setSelectedMatchIndex(readmitMatches.length - 1)}
                          style={{ padding: '4px 8px', fontSize: '12px', border: '1px solid #bfdbfe', background: 'white', cursor: 'pointer', borderRadius: '4px', opacity: selectedMatchIndex === readmitMatches.length - 1 ? 0.5 : 1 }}
                        >
                          Last &gt;|
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Details Verification Panels (Step 3) */}
                  {selectedPatient && (
                    <div style={{ border: '2px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden' }}>
                      {/* Sub-header showing IP and Name */}
                      <div style={{ background: '#475569', color: 'white', padding: '10px 15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 'bold', fontSize: '15px' }}>IP NO: {selectedPatient.patientId}</span>
                        <span style={{ fontWeight: 'bold', fontSize: '15px' }}>Name: {selectedPatient.patientName}</span>
                        <span style={{ background: selectedPatient.status === 'ADMITTED' ? '#10b981' : '#f59e0b', color: 'white', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                          {selectedPatient.status}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0', background: '#F8FAFC' }}>
                        {/* Panel 1: Personal Details */}
                        <div style={{ padding: '15px', borderRight: '1px solid #cbd5e1' }}>
                          <h4 style={{ margin: '0 0 10px 0', borderBottom: '2px solid #166534', color: '#166534', fontSize: '12px', fontWeight: 'bold', paddingBottom: '4px' }}>
                            PERSONAL DETAILS (தனிப்பட்ட விவரங்கள்)
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                            <div><strong style={{ color: '#475569' }}>Name:</strong> {selectedPatient.patientName}</div>
                            <div><strong style={{ color: '#475569' }}>Age / Gender:</strong> {selectedPatient.age} Yrs / {selectedPatient.gender}</div>
                            <div><strong style={{ color: '#475569' }}>Mobile No:</strong> {selectedPatient.mobileNo || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Aadhar No:</strong> {selectedPatient.aadharNo || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Mother's Name:</strong> {selectedPatient.motherName || 'N/A'}</div>
                          </div>
                        </div>

                        {/* Panel 2: Identity & Admission */}
                        <div style={{ padding: '15px', borderRight: '1px solid #cbd5e1' }}>
                          <h4 style={{ margin: '0 0 10px 0', borderBottom: '2px solid #1e40af', color: '#1e40af', fontSize: '12px', fontWeight: 'bold', paddingBottom: '4px' }}>
                            IDENTITY & ADMISSION (அடையாளம் & அனுமதி)
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                            <div><strong style={{ color: '#475569' }}>Case Type:</strong> {selectedPatient.caseType || 'NON MLC'}</div>
                            <div><strong style={{ color: '#475569' }}>AR No (MLC):</strong> {selectedPatient.arNo || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Admission Date:</strong> {selectedPatient.admissionDate || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Admission Time:</strong> {selectedPatient.admissionTime || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>OP No:</strong> {selectedPatient.opNo || 'N/A'}</div>
                          </div>
                        </div>

                        {/* Panel 3: Ward & Address */}
                        <div style={{ padding: '15px' }}>
                          <h4 style={{ margin: '0 0 10px 0', borderBottom: '2px solid #6b21a8', color: '#6b21a8', fontSize: '12px', fontWeight: 'bold', paddingBottom: '4px' }}>
                            WARD & ADDRESS (வார்டு & முகவரி)
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                            <div><strong style={{ color: '#475569' }}>Ward Name:</strong> {selectedPatient.wardName || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Occupation:</strong> {selectedPatient.occupation || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Income:</strong> {selectedPatient.income || 'N/A'}</div>
                            <div><strong style={{ color: '#475569' }}>Address:</strong> {selectedPatient.address || 'N/A'}</div>
                            {selectedPatient.isNewborn && (
                              <div style={{ background: '#e0f2fe', padding: '6px', borderRadius: '4px', marginTop: '4px', fontSize: '11px' }}>
                                <strong>Newborn Baby:</strong> Mother's IP {selectedPatient.motherIpNo || 'N/A'}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Confirm Box (Step 4) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '15px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0', marginTop: '10px' }}>
                    <input
                      type="checkbox"
                      id="chkDetailsVerified"
                      checked={detailsVerified}
                      onChange={(e) => setDetailsVerified(e.target.checked)}
                      style={{ width: '22px', height: '22px', cursor: 'pointer' }}
                    />
                    <label htmlFor="chkDetailsVerified" style={{ fontWeight: 'bold', color: '#166534', cursor: 'pointer', fontSize: '14px', userSelect: 'none' }}>
                      ✓ I have verified the patient's personal and admission records. (நோயாளி விவரங்கள் சரிபார்க்கப்பட்டது)
                    </label>
                  </div>
                </div>

                {/* Wizard Footer (Step 5 Actions) */}
                <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', padding: '15px 20px', background: '#F1F5F9', borderTop: '1px solid #E2E8F0' }}>
                  <button 
                    type="button" 
                    onClick={() => setShowReAdmitWizard(false)}
                    style={{ padding: '10px 20px', border: '1px solid #cbd5e1', background: 'white', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button 
                      type="button"
                      disabled={!detailsVerified || isAlreadyActive}
                      onClick={() => handleReAdmitWizardConfirm('COPY')}
                      style={{
                        padding: '10px 20px',
                        background: (detailsVerified && !isAlreadyActive) ? '#6b21a8' : '#e2e8f0',
                        color: (detailsVerified && !isAlreadyActive) ? 'white' : '#94a3b8',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: (detailsVerified && !isAlreadyActive) ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Copy size={16} /> COPY TO ADMISSION FORM
                    </button>
                    <button 
                      type="button"
                      disabled={!detailsVerified || isAlreadyActive}
                      onClick={() => handleReAdmitWizardConfirm('MOVE')}
                      style={{
                        padding: '10px 20px',
                        background: (detailsVerified && !isAlreadyActive) ? '#16a34a' : '#e2e8f0',
                        color: (detailsVerified && !isAlreadyActive) ? 'white' : '#94a3b8',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: (detailsVerified && !isAlreadyActive) ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <ArrowRightCircle size={16} /> MOVE TO ACTION RECORD
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        <div className={`form-container glass-panel ${activeTab === 'ADMISSION' ? 'admission-form-container-override' : ''}`}>
          {activeTab === 'DASHBOARD' && (
            <div style={{ padding: '0.5rem 0' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
                <div style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #3b82f6', background: 'white', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>Total Registrations</span>
                    <div style={{ background: '#eff6ff', padding: '0.5rem', borderRadius: '8px', color: '#3b82f6' }}><UserPlus size={20} /></div>
                  </div>
                  <div style={{ fontSize: '1.875rem', fontWeight: 700, color: '#1e293b' }}>{patients?.length || 0}</div>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Total patient records</p>
                </div>

                <div style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #10b981', background: 'white', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>Active In-Patients</span>
                    <div style={{ background: '#ecfdf5', padding: '0.5rem', borderRadius: '8px', color: '#10b981' }}><BedDouble size={20} /></div>
                  </div>
                  <div style={{ fontSize: '1.875rem', fontWeight: 700, color: '#1e293b' }}>{activePatients?.length || 0}</div>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Currently in hospital wards</p>
                </div>

                <div style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #f59e0b', background: 'white', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>Discharged Patients</span>
                    <div style={{ background: '#fffbeb', padding: '0.5rem', borderRadius: '8px', color: '#f59e0b' }}><ClipboardCheck size={20} /></div>
                  </div>
                  <div style={{ fontSize: '1.875rem', fontWeight: 700, color: '#1e293b' }}>{dischargeRecords?.length || 0}</div>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Discharge history count</p>
                </div>

                <div style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #8b5cf6', background: 'white', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>Hospital Diet Plan</span>
                    <div style={{ background: '#f5f3ff', padding: '0.5rem', borderRadius: '8px', color: '#8b5cf6' }}><UtensilsCrossed size={20} /></div>
                  </div>
                  <div style={{ fontSize: '1.875rem', fontWeight: 700, color: '#1e293b' }}>{activePatients?.length || 0}</div>
                  <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>Active meal plans</p>
                </div>
              </div>

              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#1e293b', marginBottom: '1rem' }}>Quick Actions & Operations</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <button onClick={() => setActiveTab('ADMISSION')} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: '#1e293b' }}>
                  <UserPlus style={{ color: '#2563eb' }} size={24} />
                  <div>
                    <div>New Admission</div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#64748b' }}>Register new patient entry</span>
                  </div>
                </button>
                <button onClick={() => setActiveTab('ACTIVE_PATIENTS')} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: '#1e293b' }}>
                  <BedDouble style={{ color: '#10b981' }} size={24} />
                  <div>
                    <div>Active Patients</div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#64748b' }}>View current ward occupancy</span>
                  </div>
                </button>
                <button onClick={() => navigate('/discharge')} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: '#1e293b' }}>
                  <DoorOpen style={{ color: '#ef4444' }} size={24} />
                  <div>
                    <div>Discharge Entry</div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#64748b' }}>Process patient discharge</span>
                  </div>
                </button>
                <button onClick={() => setActiveTab('ADMISSION_REPORT')} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', textAlign: 'left', fontWeight: 600, color: '#1e293b' }}>
                  <BarChart3 style={{ color: '#8b5cf6' }} size={24} />
                  <div>
                    <div>Report Centre</div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#64748b' }}>Analytics & reports</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'SETTINGS' && (
            <div style={{ padding: '0.5rem 0' }}>
              <div style={{ padding: '2rem', borderRadius: '12px', background: 'white', border: '1px solid #e2e8f0' }}>
                <h3 style={{ marginTop: 0, marginBottom: '1.5rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Settings size={22} style={{ color: '#2563eb' }} /> General Hospital Configuration
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem' }}>Hospital Name</label>
                    <input type="text" className="search-input" value="Government Headquarters Hospital" readOnly style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', backgroundColor: '#f8fafc' }} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem' }}>System Version</label>
                    <input type="text" className="search-input" value="Hospital Admission System v2.4.0" readOnly style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', backgroundColor: '#f8fafc' }} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem' }}>API Base URL</label>
                    <input type="text" className="search-input" value={API_BASE_URL} readOnly style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', backgroundColor: '#f8fafc' }} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, color: '#475569', fontSize: '0.875rem' }}>Language Support</label>
                    <input type="text" className="search-input" value="English / தமிழ்" readOnly style={{ padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', backgroundColor: '#f8fafc' }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'RECORDS' || activeTab === 'DISCHARGE_RECORDS' || activeTab === 'ACTIVE_PATIENTS' || activeTab === 'TEMPORARY_ACTIVE_PATIENTS' || activeTab === 'DESTINATION_RECORDS') && viewMode !== 'PRINT' && (
            <div className="records-view">
              {activeTab === 'DISCHARGE_RECORDS' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'flex-end', backgroundColor: '#f8fafc', padding: '1.25rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Discharge Date From</label>
                    <input
                      type="date"
                      value={dischargeFilterDateFrom}
                      onChange={(e) => setDischargeFilterDateFrom(e.target.value)}
                      className="search-input"
                      style={{ padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Discharge Date To</label>
                    <input
                      type="date"
                      value={dischargeFilterDateTo}
                      onChange={(e) => setDischargeFilterDateTo(e.target.value)}
                      className="search-input"
                      style={{ padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Discharge Number</label>
                    <input
                      type="text"
                      value={dischargeFilterNo}
                      onChange={(e) => setDischargeFilterNo(e.target.value)}
                      placeholder="e.g. MLC-1"
                      className="search-input"
                      style={{ padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Patient ID</label>
                    <input
                      type="text"
                      value={dischargeFilterPatientId}
                      onChange={(e) => setDischargeFilterPatientId(e.target.value)}
                      placeholder="e.g. 2026-1"
                      className="search-input"
                      style={{ padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontWeight: '600', color: '#475569', fontSize: '0.85rem' }}>Name & Relation Name</label>
                    <input
                      type="text"
                      value={dischargeFilterName}
                      onChange={(e) => setDischargeFilterName(e.target.value)}
                      placeholder="e.g. TEST-1"
                      className="search-input"
                      style={{ padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', width: '100%', boxSizing: 'border-box', backgroundColor: 'white' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', minWidth: '180px' }}>
                    <button
                      onClick={handleApplyDischargeFilters}
                      className="btn btn-primary"
                      style={{ flexGrow: 1, padding: '0.6rem', height: '40px', backgroundColor: '#3b82f6', border: 'none', fontWeight: '600', cursor: 'pointer' }}
                    >
                      Filter
                    </button>
                    <button
                      onClick={handleResetDischargeFilters}
                      className="btn btn-outline"
                      style={{ flexGrow: 1, padding: '0.6rem', height: '40px', border: '1px solid #cbd5e1', backgroundColor: 'white', fontWeight: '600', cursor: 'pointer' }}
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}

              {activeTab !== 'RECORDS' && (
  <div className="records-controls" style={{ 
    marginBottom: activeTab === 'ACTIVE_PATIENTS' ? '0.35rem' : '1.5rem', 
    display: 'flex', 
    flexDirection: 'column', 
    gap: activeTab === 'ACTIVE_PATIENTS' ? '0.35rem' : '0.75rem',
    padding: activeTab === 'ACTIVE_PATIENTS' ? '0.35rem 0.6rem' : undefined,
    backgroundColor: activeTab === 'ACTIVE_PATIENTS' ? '#ffffff' : undefined,
    border: activeTab === 'ACTIVE_PATIENTS' ? '1px solid #e2e8f0' : undefined,
    borderRadius: activeTab === 'ACTIVE_PATIENTS' ? '6px' : undefined,
    boxShadow: activeTab === 'ACTIVE_PATIENTS' ? '0 1px 2px rgba(0,0,0,0.03)' : undefined
  }}>
                {filters.map((filter, index) => (
                  <div key={index} style={{ display: 'flex', gap: activeTab === 'ACTIVE_PATIENTS' ? '0.35rem' : '1rem', alignItems: 'center' }}>
                    {filter.subType === 'Between' ? (
                      <div style={{ display: 'flex', gap: '0.4rem', flexGrow: 1 }}>
                        <input
                          type={filter.column === 'Admission Date' || filter.column === 'Discharge Date' ? 'date' : 'time'}
                          value={filter.rangeStart || ''}
                          onChange={(e) => updateFilter(index, 'rangeStart', e.target.value)}
                          className="search-input"
                          style={{ 
                            width: '50%', 
                            padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.6rem' : '0.75rem 1rem', 
                            height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                            borderRadius: '0.4rem', 
                            border: '1px solid var(--border-color)', 
                            fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem' 
                          }}
                        />
                        <span style={{ alignSelf: 'center', fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.8rem' : undefined }}>to</span>
                        <input
                          type={filter.column === 'Admission Date' || filter.column === 'Discharge Date' ? 'date' : 'time'}
                          value={filter.rangeEnd || ''}
                          onChange={(e) => updateFilter(index, 'rangeEnd', e.target.value)}
                          className="search-input"
                          style={{ 
                            width: '50%', 
                            padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.6rem' : '0.75rem 1rem', 
                            height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                            borderRadius: '0.4rem', 
                            border: '1px solid var(--border-color)', 
                            fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem' 
                          }}
                        />
                      </div>
                    ) : (filter.subType === 'AM' || filter.subType === 'PM') ? (
                      <div style={{ flexGrow: 1, padding: activeTab === 'ACTIVE_PATIENTS' ? '0.35rem 0.6rem' : '0.75rem 1rem', borderRadius: '0.4rem', border: '1px dashed var(--primary)', backgroundColor: 'rgba(59, 130, 246, 0.05)', color: 'var(--primary)', textAlign: 'center', fontWeight: 'bold', fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : undefined }}>
                        Showing {filter.subType} Patients Only
                      </div>
                    ) : (
                      <div style={{ position: 'relative', flexGrow: 1, display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder={
                            filter.searchMode === 'DUPLICATE'
                              ? (filter.column === 'All Columns'
                                  ? 'Search Duplicate records... (Enter value or leave empty for all duplicates)'
                                  : `Duplicate Record: Enter ${filter.column} to match, or leave blank to show all duplicates`)
                              : (filter.column === 'Admission Date' && filter.subType === 'Year' ? 'e.g. 2026' :
                                  filter.column === 'Admission Date' && filter.subType === 'Month' ? 'e.g. 04' :
                                    filter.column === 'Admission Date' && filter.subType === 'Date' ? 'e.g. 19' :
                                      filter.column === 'Admission Time' && filter.subType === 'Hour' ? 'e.g. 05 or 5' :
                                        filter.column === 'Admission Time' && filter.subType === 'Minute' ? 'e.g. 30' :
                                          `Search by ${filter.column}...`)
                          }
                          value={filter.value}
                          onChange={(e) => updateFilter(index, 'value', e.target.value)}
                          className="search-input"
                          style={{
                            width: '100%',
                            padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.6rem' : '0.75rem 1rem',
                            height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                            borderRadius: '0.4rem',
                            border: '1px solid var(--border-color)',
                            backgroundColor: 'white',
                            fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem',
                            transition: 'all 0.2s ease',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}
                    <select
                      value={filter.column}
                      onChange={(e) => updateFilter(index, 'column', e.target.value)}
                      style={{ 
                        padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.55rem' : '0.75rem 1rem', 
                        height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                        borderRadius: '0.4rem', 
                        border: '1px solid var(--border-color)', 
                        fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem', 
                        backgroundColor: 'white', 
                        minWidth: activeTab === 'ACTIVE_PATIENTS' ? '135px' : '180px' 
                      }}
                    >
                      <option value="All Columns">All Columns</option>
                      {FILTER_COLUMNS[activeTab]?.map(col => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    {filter.column === 'Address' && (
                      <select
                        value={filter.addressType || 'All'}
                        onChange={(e) => updateFilter(index, 'addressType', e.target.value)}
                        style={{ 
                          padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.5rem' : '0.75rem 1rem', 
                          height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                          borderRadius: '0.4rem', 
                          border: '1px solid var(--border-color)', 
                          fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem', 
                          backgroundColor: 'white', 
                          minWidth: activeTab === 'ACTIVE_PATIENTS' ? '110px' : '150px' 
                        }}
                      >
                        <option value="All">Full Address</option>
                        <option value="Village">Village / Town</option>
                        <option value="Taluk">Taluk</option>
                        <option value="District">District</option>
                      </select>
                    )}
                    {(filter.column === 'Admission Date' || filter.column === 'Discharge Date') && (
                      <select
                        value={filter.subType || 'All'}
                        onChange={(e) => updateFilter(index, 'subType', e.target.value)}
                        style={{ 
                          padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.5rem' : '0.75rem 1rem', 
                          height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                          borderRadius: '0.4rem', 
                          border: '1px solid var(--border-color)', 
                          fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem', 
                          backgroundColor: 'white', 
                          minWidth: activeTab === 'ACTIVE_PATIENTS' ? '110px' : '130px' 
                        }}
                      >
                        <option value="All">Exact Date</option>
                        <option value="Date">Day</option>
                        <option value="Month">Month</option>
                        <option value="Year">Year</option>
                        <option value="Between">Between (Range)</option>
                      </select>
                    )}
                    {(filter.column === 'Admission Time' || filter.column === 'Discharge Time') && (
                      <select
                        value={filter.subType || 'All'}
                        onChange={(e) => updateFilter(index, 'subType', e.target.value)}
                        style={{ 
                          padding: activeTab === 'ACTIVE_PATIENTS' ? '0.3rem 0.5rem' : '0.75rem 1rem', 
                          height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                          borderRadius: '0.4rem', 
                          border: '1px solid var(--border-color)', 
                          fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.82rem' : '1rem', 
                          backgroundColor: 'white', 
                          minWidth: activeTab === 'ACTIVE_PATIENTS' ? '110px' : '130px' 
                        }}
                      >
                        <option value="All">Exact Time</option>
                        <option value="Hour">Hour</option>
                        <option value="Minute">Minute</option>
                        <option value="AM">Morning (AM)</option>
                        <option value="PM">Evening (PM)</option>
                        <option value="Between">Between (Range)</option>
                      </select>
                    )}
                    {filters.length > 1 && (
                      <button
                        onClick={() => removeFilter(index)}
                        style={{ 
                          padding: activeTab === 'ACTIVE_PATIENTS' ? '0.2rem 0.45rem' : '0.75rem', 
                          height: activeTab === 'ACTIVE_PATIENTS' ? '30px' : undefined,
                          borderRadius: '0.4rem', 
                          border: 'none', 
                          backgroundColor: '#fee2e2', 
                          color: '#ef4444', 
                          cursor: 'pointer', 
                          fontWeight: 'bold',
                          fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.8rem' : undefined
                        }}
                        title="Remove Filter"
                      >
                        X
                      </button>
                    )}
                  </div>
                ))}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem', marginTop: activeTab === 'ACTIVE_PATIENTS' ? '2px' : undefined }}>
                  <button
                    onClick={addFilter}
                    style={{ 
                      padding: activeTab === 'ACTIVE_PATIENTS' ? '0.2rem 0.55rem' : '0.5rem 1rem', 
                      height: activeTab === 'ACTIVE_PATIENTS' ? '26px' : undefined,
                      borderRadius: '0.4rem', 
                      border: '1px dashed var(--primary)', 
                      backgroundColor: 'transparent', 
                      color: 'var(--primary)', 
                      cursor: 'pointer', 
                      fontWeight: '500', 
                      fontSize: activeTab === 'ACTIVE_PATIENTS' ? '0.78rem' : '0.9rem' 
                    }}
                  >
                    + Add Filter
                  </button>
                  {filters.some(f => f.searchMode === 'DUPLICATE') && (
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#7c3aed', backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', padding: '0.35rem 0.75rem', borderRadius: '6px' }}>
                      📑 Duplicate Record Search Active — Showing duplicate records only (View-Only)
                    </span>
                  )}
                </div>
              </div>
              )}

              {activeTab === 'RECORDS' && (
                <>
                  {/* Top Navigation Toolbar */}
                  <div className="records-range-toolbar" style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '1rem',
                    marginBottom: '1rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    {/* Row 1: Range Dropdown, Navigation Arrows, Pagination Numbers, Go To Page */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}>
                      {/* Left: Range Dropdown */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <label style={{ fontWeight: '700', fontSize: '0.9rem', color: '#1e293b', whiteSpace: 'nowrap' }}>
                          Select IP Number Range:
                        </label>
                        <select
                          value={selectedIpRange ? selectedIpRange.from : 27001}
                          onChange={(e) => {
                            const found = availableIpRanges.find(r => r.from === Number(e.target.value));
                            if (found) {
                              setSelectedIpRange(found);
                              setPatientsPage(0);
                              setRangeGoToPage('1');
                            }
                          }}
                          style={{
                            padding: '0.5rem 0.85rem',
                            borderRadius: '6px',
                            border: '2px solid #2563eb',
                            backgroundColor: '#eff6ff',
                            color: '#1e40af',
                            fontWeight: '700',
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            outline: 'none'
                          }}
                        >
                          {[...availableIpRanges].reverse().map(r => (
                            <option key={r.from} value={r.from}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Center / Navigation Arrows & Numbers */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={handleNavBack}
                          disabled={patientsPage === 0}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: patientsPage === 0 ? '#f1f5f9' : '#ffffff',
                            color: patientsPage === 0 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: patientsPage === 0 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          ← Back
                        </button>
                        <button
                          type="button"
                          onClick={handleNavForward}
                          disabled={patientsPage >= patientsTotalPages - 1}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: patientsPage >= patientsTotalPages - 1 ? '#f1f5f9' : '#ffffff',
                            color: patientsPage >= patientsTotalPages - 1 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: patientsPage >= patientsTotalPages - 1 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          Forward →
                        </button>
                        <button
                          type="button"
                          onClick={handleNavUp}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Top"
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          onClick={handleNavDown}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Bottom"
                        >
                          ↓ Down
                        </button>

                        {/* Pagination Numbers Pills */}
                        {renderPaginationPills()}
                      </div>

                      {/* Right: Go to page */}
                      <form onSubmit={handleGoToPage} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: '600' }}>Go to page:</span>
                        <input
                          type="number"
                          min="1"
                          max={patientsTotalPages || 1}
                          value={rangeGoToPage}
                          onChange={(e) => setRangeGoToPage(e.target.value)}
                          style={{
                            width: '55px',
                            padding: '0.35rem 0.4rem',
                            borderRadius: '4px',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            fontSize: '0.85rem'
                          }}
                        />
                        <button
                          type="submit"
                          style={{
                            padding: '0.35rem 0.75rem',
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            fontSize: '0.85rem'
                          }}
                        >
                          Go
                        </button>
                      </form>
                    </div>

                    {/* Row 2: Search Input & Action Buttons */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      borderTop: '1px solid #f1f5f9',
                      paddingTop: '0.75rem'
                    }}>
                      {/* Left: Search input */}
                      <div style={{ flexGrow: 1, minWidth: '280px' }}>
                        <input
                          type="text"
                          placeholder={`Search in selected range (${selectedIpRange.label})...`}
                          value={patientsQuery}
                          onChange={(e) => {
                            setPatientsQuery(e.target.value);
                            setPatientsPage(0);
                          }}
                          className="search-input"
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.9rem',
                            backgroundColor: '#ffffff'
                          }}
                        />
                      </div>

                      {/* Right: Action buttons */}
                      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleOpenDuplicateSearch('RECORDS')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            backgroundColor: '#4f46e5',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.5rem 0.85rem',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(79, 70, 229, 0.2)'
                          }}
                          title="Duplicate Search in Patient Records"
                        >
                          <Copy size={16} />
                          <span>Duplicate Search</span>
                        </button>

                        <button
                          type="button"
                          className="btn no-print"
                          onClick={handleOpenMissingIpModal}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            backgroundColor: '#ffff00',
                            color: '#991b1b',
                            border: '2px solid #eab308',
                            borderRadius: '6px',
                            padding: '0.5rem 0.85rem',
                            fontWeight: '700',
                            fontSize: '0.85rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(234, 179, 8, 0.35)'
                          }}
                          title="Missing IP Number / விடுபட்ட IP எண்கள்"
                        >
                          <span>⚠️</span>
                          <span>MISSING IP NUMBER</span>
                          {missingIpData && missingIpData.totalMissingIpNumbers > 0 && (
                            <span style={{ backgroundColor: '#dc2626', color: '#ffffff', borderRadius: '10px', padding: '1px 6px', fontSize: '11px', fontWeight: '800' }}>
                              {missingIpData.totalMissingIpNumbers}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={downloadRangeAsExcel}
                          className="btn"
                          style={{
                            backgroundColor: '#107c41',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.5rem 0.85rem',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(16, 124, 65, 0.25)'
                          }}
                          title="Download Range Excel"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                          <span>Download Excel</span>
                        </button>

                        <button
                          type="button"
                          onClick={downloadRangeAsPdf}
                          disabled={pdfDownloading}
                          className="btn"
                          style={{
                            backgroundColor: '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.5rem 0.85rem',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: pdfDownloading ? 'wait' : 'pointer',
                            boxShadow: '0 1px 3px rgba(220, 38, 38, 0.25)'
                          }}
                          title="Download Range PDF (Pre-generated instant download)"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                          <span>{pdfDownloading ? 'Downloading...' : 'Download PDF'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Subheader bar with green badge, showing info, rows per page */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      backgroundColor: '#f8fafc',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '0.85rem',
                          fontWeight: '700',
                          color: '#15803d',
                          backgroundColor: '#dcfce7',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '6px',
                          border: '1px solid #bbf7d0'
                        }}>
                          Selected IP Range: <strong>{selectedIpRange.label}</strong> | Total Records: <strong>{totalRangeRecords}</strong>
                        </span>
                        <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '500' }}>
                          Showing {totalRangeRecords === 0 ? 0 : patientsPage * rowsPerPage + 1} - {Math.min((patientsPage + 1) * rowsPerPage, totalRangeRecords)} of {totalRangeRecords} records
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.82rem', color: '#475569', fontWeight: '600' }}>Records per page:</label>
                        <select
                          value={rowsPerPage}
                          onChange={(e) => {
                            setRowsPerPage(Number(e.target.value));
                            setPatientsPage(0);
                          }}
                          style={{ padding: '0.3rem 0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.82rem', cursor: 'pointer' }}
                        >
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                          <option value={500}>500</option>
                          <option value={1000}>1000 (Entire Range)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Table & Content */}
                  {loadingRecords ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b', fontSize: '1.1rem' }}>
                      <p>Loading patient records for range {selectedIpRange.label}...</p>
                    </div>
                  ) : patients.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                      <p style={{ color: '#64748b', fontSize: '1rem', fontWeight: '600' }}>
                        No patient records found in IP Range {selectedIpRange.label}.
                      </p>
                    </div>
                  ) : (
                    <>
                      <DragScrollContainer>
                        <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid var(--border-color)' }}>
                              <th style={{ padding: '1rem', width: '70px', textAlign: 'center', fontWeight: 'bold', color: '#1e3a8a' }}>Sl.No</th>
                              {renderSortTh('Patient ID', recordsSort, handleSortRecords)}
                              {renderSortTh('Name', recordsSort, handleSortRecords)}
                              {renderSortTh('Age', recordsSort, handleSortRecords)}
                              {renderSortTh('Gender', recordsSort, handleSortRecords)}
                              {renderSortTh('Case Type', recordsSort, handleSortRecords)}
                              {renderSortTh('Admission Date', recordsSort, handleSortRecords)}
                              <th style={{ padding: '1rem', fontWeight: 'bold', color: '#1e40af', textAlign: 'center' }}>Full Details</th>
                              <th style={{ padding: '1rem', fontWeight: 'bold', textAlign: 'center' }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedFilteredPatients.map((patient, pIdx) => {
                              const slNo = (totalRangeRecords || sortedFilteredPatients.length) - (patientsPage * (rowsPerPage || 50) + pIdx);
                              if (patient.isMissingRecord) {
                                return (
                                  <tr key={patient.id} style={{ borderBottom: '2px solid #fde68a', backgroundColor: '#fffbeb' }}>
                                    <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#94a3b8', textAlign: 'center' }}>{slNo}</td>
                                    <td style={{ padding: '0.85rem 1rem', fontWeight: '800', color: '#dc2626', fontFamily: 'monospace', fontSize: '1.05rem' }}>
                                      {patient.patientId} ⚠️
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#b45309' }}>
                                      {patient.patientName}
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', color: '#94a3b8' }}>—</td>
                                    <td style={{ padding: '0.85rem 1rem', color: '#94a3b8' }}>—</td>
                                    <td style={{ padding: '0.85rem 1rem', color: '#94a3b8' }}>—</td>
                                    <td style={{ padding: '0.85rem 1rem', color: '#b45309', fontWeight: '700' }}>{patient.admissionDate}</td>
                                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center', color: '#94a3b8' }}>—</td>
                                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                                      <span style={{
                                        padding: '0.25rem 0.65rem',
                                        borderRadius: '999px',
                                        fontSize: '0.75rem',
                                        fontWeight: '800',
                                        backgroundColor: '#fee2e2',
                                        color: '#991b1b',
                                        border: '1.5px solid #fca5a5'
                                      }}>
                                        MISSING / விடுபட்டது
                                      </span>
                                    </td>
                                  </tr>
                                );
                              }

                              return (
                                <tr key={patient.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                  <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#64748b', textAlign: 'center', backgroundColor: '#f8fafc' }}>
                                    {slNo}
                                  </td>
                                  <td style={{ padding: '0.85rem 1rem', fontWeight: '700', fontFamily: 'monospace', color: '#1e40af' }}>
                                    {patient.patientId || 'N/A'}
                                  </td>
                                  <td style={{ padding: '0.85rem 1rem', fontWeight: '600' }}>
                                    {patient.patientName}
                                  </td>
                                  <td style={{ padding: '0.85rem 1rem' }}>{patient.age}</td>
                                  <td style={{ padding: '0.85rem 1rem' }}>{patient.gender || 'N/A'}</td>
                                  <td style={{ padding: '0.85rem 1rem' }}>
                                    <span style={{
                                      padding: '0.2rem 0.5rem',
                                      borderRadius: '4px',
                                      fontSize: '0.8rem',
                                      fontWeight: '600',
                                      backgroundColor: patient.caseType === 'MLC' ? '#fee2e2' : '#eff6ff',
                                      color: patient.caseType === 'MLC' ? '#991b1b' : '#1e40af'
                                    }}>
                                      {patient.caseType || 'N/A'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '0.85rem 1rem' }}>{patient.admissionDate}</td>
                                  <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                                    <button
                                      type="button"
                                      onClick={() => openPatientFullDetailsModal(patient)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        backgroundColor: '#2563eb',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '0.4rem 0.85rem',
                                        fontWeight: '700',
                                        fontSize: '0.84rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 1px 3px rgba(37, 99, 235, 0.3)'
                                      }}
                                      title="Click to view complete patient details in popup"
                                    >
                                      📄 Full Details
                                    </button>
                                  </td>
                                  <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                                    {patient.caseFileName ? (
                                      <button 
                                        onClick={() => handleViewCaseFile(patient.patientId)}
                                        style={{ padding: '0.35rem 0.7rem', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500' }}
                                      >
                                        View Case File
                                      </button>
                                    ) : (
                                      <button 
                                        onClick={() => handleEditClick(patient)}
                                        style={{ padding: '0.35rem 0.7rem', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </DragScrollContainer>

                      {/* Bottom Pagination Controls */}
                      <div className="no-print" style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '1.25rem',
                        marginBottom: '1.5rem',
                        padding: '0.85rem 1rem',
                        backgroundColor: '#f8fafc',
                        borderRadius: '0.5rem',
                        border: '1px solid #e2e8f0',
                        flexWrap: 'wrap',
                        gap: '1rem'
                      }}>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button 
                            onClick={handleNavBack} 
                            disabled={patientsPage === 0}
                            style={{ padding: '0.45rem 1rem', backgroundColor: patientsPage === 0 ? '#f1f5f9' : '#e2e8f0', color: patientsPage === 0 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: patientsPage === 0 ? 'not-allowed' : 'pointer', fontSize: '0.85rem' }}
                          >
                            ← Previous
                          </button>
                          <button 
                            onClick={handleNavForward} 
                            disabled={patientsPage >= patientsTotalPages - 1}
                            style={{ padding: '0.45rem 1rem', backgroundColor: patientsPage >= patientsTotalPages - 1 ? '#f1f5f9' : '#e2e8f0', color: patientsPage >= patientsTotalPages - 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: patientsPage >= patientsTotalPages - 1 ? 'not-allowed' : 'pointer', fontSize: '0.85rem' }}
                          >
                            Next →
                          </button>
                          {renderPaginationPills()}
                        </div>

                        <span style={{ color: '#475569', fontWeight: '600', fontSize: '0.9rem' }}>
                          Page {patientsPage + 1} of {patientsTotalPages || 1}
                        </span>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                          <select 
                            value={rowsPerPage} 
                            onChange={(e) => { 
                              setRowsPerPage(Number(e.target.value)); 
                              setPatientsPage(0);
                            }}
                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                          >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value={500}>500</option>
                            <option value={1000}>1000</option>
                          </select>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {activeTab === 'ACTIVE_PATIENTS' && (
                <>


                      
                  {/* Top Navigation Toolbar for Active Patients */}
                  <div className="records-range-toolbar" style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    padding: '0.45rem 0.75rem',
                    marginBottom: '0.35rem',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem'
                  }}>
                    {/* Row 1: Range Dropdown, Navigation Arrows, Pagination Numbers, Go To Page */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.45rem'
                    }}>
                      {/* Left: Range Dropdown */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <label style={{ fontWeight: '700', fontSize: '0.82rem', color: '#166534', whiteSpace: 'nowrap' }}>
                          Select IP Number Range:
                        </label>
                        <select
                          value={selectedActiveIpRange ? selectedActiveIpRange.from : 0}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val === 0) {
                              setSelectedActiveIpRange({ from: 0, to: 999999, label: 'All Ranges (அனைத்து Ranges)' });
                            } else {
                              const found = availableIpRanges.find(r => r.from === val);
                              if (found) setSelectedActiveIpRange(found);
                            }
                            setActivePatientsPage(0);
                            setActiveRangeGoToPage('1');
                          }}
                          style={{
                            padding: '0.25rem 0.55rem',
                            height: '29px',
                            borderRadius: '5px',
                            border: '1.5px solid #16a34a',
                            backgroundColor: '#f0fdf4',
                            color: '#166534',
                            fontWeight: '700',
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                            outline: 'none'
                          }}
                        >
                          <option value={0}>All Ranges (அனைத்து Ranges - 156 Patients)</option>
                          {[...availableIpRanges].reverse().map(r => (
                            <option key={r.from} value={r.from}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Center / Navigation Arrows & Controls */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setActivePatientsPage(prev => Math.max(prev - 1, 0))}
                          disabled={activePatientsPage === 0}
                          style={{
                            padding: '0.25rem 0.55rem',
                            height: '29px',
                            backgroundColor: activePatientsPage === 0 ? '#f1f5f9' : '#ffffff',
                            color: activePatientsPage === 0 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '5px',
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            cursor: activePatientsPage === 0 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          ← Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePatientsPage(prev => Math.min(prev + 1, activePatientsTotalPages - 1))}
                          disabled={activePatientsPage >= activePatientsTotalPages - 1}
                          style={{
                            padding: '0.25rem 0.55rem',
                            height: '29px',
                            backgroundColor: activePatientsPage >= activePatientsTotalPages - 1 ? '#f1f5f9' : '#ffffff',
                            color: activePatientsPage >= activePatientsTotalPages - 1 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '5px',
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            cursor: activePatientsPage >= activePatientsTotalPages - 1 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          Forward →
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                          style={{
                            padding: '0.25rem 0.5rem',
                            height: '29px',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '5px',
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Top"
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
                          style={{
                            padding: '0.25rem 0.5rem',
                            height: '29px',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '5px',
                            fontWeight: '600',
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Bottom"
                        >
                          ↓ Down
                        </button>
                      </div>

                      {/* Right: Go to page */}
                      <form onSubmit={(e) => {
                        e.preventDefault();
                        const pNum = parseInt(activeRangeGoToPage, 10);
                        if (!isNaN(pNum) && pNum >= 1 && pNum <= activePatientsTotalPages) {
                          setActivePatientsPage(pNum - 1);
                        }
                      }} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: '600' }}>Go to page:</span>
                        <input
                          type="number"
                          min="1"
                          max={activePatientsTotalPages || 1}
                          value={activeRangeGoToPage}
                          onChange={(e) => setActiveRangeGoToPage(e.target.value)}
                          style={{
                            width: '45px',
                            padding: '0.2rem 0.35rem',
                            height: '29px',
                            borderRadius: '4px',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            fontSize: '0.82rem'
                          }}
                        />
                        <button
                          type="submit"
                          style={{
                            padding: '0.25rem 0.6rem',
                            height: '29px',
                            backgroundColor: '#16a34a',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            fontSize: '0.8rem'
                          }}
                        >
                          Go
                        </button>
                      </form>
                    </div>

                    {/* Row 2: Search Input & Switch to Temporary Active button */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.45rem',
                      borderTop: '1px solid #f1f5f9',
                      paddingTop: '0.35rem'
                    }}>
                      <div style={{ flexGrow: 1, minWidth: '260px' }}>
                        <input
                          type="text"
                          placeholder="Search in Active Patients (ID, Name, Ward, Phone, Case Type)..."
                          value={activePatientsQuery}
                          onChange={(e) => {
                            setActivePatientsQuery(e.target.value);
                            setActivePatientsPage(0);
                          }}
                          className="search-input"
                          style={{
                            width: '100%',
                            padding: '0.35rem 0.65rem',
                            height: '31px',
                            borderRadius: '5px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.84rem',
                            backgroundColor: '#ffffff',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setActiveTab('TEMPORARY_ACTIVE_PATIENTS')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            backgroundColor: '#0891b2',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '5px',
                            padding: '0.3rem 0.75rem',
                            height: '31px',
                            fontWeight: '700',
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(8, 145, 178, 0.2)'
                          }}
                          title="Open Temporary Active Patients Module"
                        >
                          <Clock size={15} />
                          <span>Temporary Active Patients ({filteredTemporaryActivePatients ? filteredTemporaryActivePatients.length : 596})</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* RESTORED ACTIVE PATIENTS FILTER UI */}
                  {(() => {
                    const stats = getActiveReportStats();
                    const totalAdmitted = (stats.maleCount || 0) + (stats.femaleCount || 0) + (stats.maleChildCount || 0) + (stats.femaleChildCount || 0);
                    return (
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between', 
                        backgroundColor: '#f8fafc', 
                        padding: '0.35rem 0.75rem', 
                        borderRadius: '6px', 
                        marginBottom: '0.35rem', 
                        border: '1px solid #e2e8f0', 
                        flexWrap: 'wrap', 
                        gap: '0.5rem' 
                      }}>
                        {/* Summary counts */}
                        <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#4338ca', fontWeight: '700', fontSize: '0.8rem' }}>Male</span>
                            <span style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b' }}>{stats.maleCount}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#4338ca', fontWeight: '700', fontSize: '0.8rem' }}>Female</span>
                            <span style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b' }}>{stats.femaleCount}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#4338ca', fontWeight: '700', fontSize: '0.8rem' }}>Male Childed</span>
                            <span style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b' }}>{stats.maleChildCount}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#4338ca', fontWeight: '700', fontSize: '0.8rem' }}>Female Childed</span>
                            <span style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e293b' }}>{stats.femaleChildCount}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#fee2e2', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid #fecaca' }}>
                            <span style={{ color: '#991b1b', fontWeight: '800', fontSize: '0.82rem' }}>Total</span>
                            <span style={{ fontSize: '1rem', fontWeight: '800', color: '#b91c1c' }}>{totalAdmitted || stats.total || sortedFilteredActivePatients.length}</span>
                          </div>
                        </div>

                        {/* Ward Name & Dates in the SAME compact row */}
                        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#312e81', fontWeight: '700', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>Ward Name</span>
                            <select 
                              value={activeReportWard} 
                              onChange={(e) => setActiveReportWard(e.target.value)} 
                              style={{ padding: '0.2rem 0.45rem', height: '28px', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none', fontSize: '0.82rem', backgroundColor: '#ffffff' }}
                            >
                              <option value="">All Wards</option>
                              {ALLOWED_WARDS.map(w => <option key={w} value={w}>{w}</option>)}
                            </select>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#312e81', fontWeight: '700', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>Period From</span>
                            <input 
                              type="date" 
                              value={activeReportDateFrom} 
                              onChange={(e) => setActiveReportDateFrom(e.target.value)} 
                              style={{ padding: '0.2rem 0.4rem', height: '28px', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none', fontSize: '0.82rem', backgroundColor: '#ffffff' }} 
                            />
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <span style={{ color: '#312e81', fontWeight: '700', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>To</span>
                            <input 
                              type="date" 
                              value={activeReportDateTo} 
                              onChange={(e) => setActiveReportDateTo(e.target.value)} 
                              style={{ padding: '0.2rem 0.4rem', height: '28px', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none', fontSize: '0.82rem', backgroundColor: '#ffffff' }} 
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div style={{ fontWeight: '700', color: '#16a34a', fontSize: '0.84rem' }}>
                        {sortedFilteredActivePatients.length} active patient{sortedFilteredActivePatients.length !== 1 ? 's' : ''} currently admitted
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: '700', color: '#166534', backgroundColor: '#f0fdf4', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #bbf7d0' }}>
                        வரிசை: <strong>{activeDuplicateFilter ? `${activeDuplicateFilter.column} (Duplicate)` : activePatientsSort.column}</strong> ({activeDuplicateFilter || activePatientsSort.direction === 'desc' ? 'இறங்கு வரிசை Z-A, 10,9,8,7,6...' : 'ஏறு வரிசை A-Z, 1,2,3,4,5...'})
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <button 
                        type="button"
                        className="btn"
                        onClick={() => handleOpenDuplicateSearch('ACTIVE_PATIENTS')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          backgroundColor: '#4f46e5',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '5px',
                          padding: '0.3rem 0.75rem',
                          height: '29px',
                          fontWeight: '600',
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          boxShadow: '0 1px 2px rgba(79, 70, 229, 0.2)'
                        }}
                        title="Duplicate Search in Active Patients"
                      >
                        <Copy size={15} />
                        <span>Duplicate Search</span>
                      </button>

                      <button 
                        type="button"
                        className="btn no-print"
                        onClick={handleOpenMissingIpModal}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          backgroundColor: '#ffff00',
                          color: '#991b1b',
                          border: '1.5px solid #eab308',
                          borderRadius: '5px',
                          padding: '0.3rem 0.75rem',
                          height: '29px',
                          fontWeight: '700',
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          boxShadow: '0 1px 2px rgba(234, 179, 8, 0.25)'
                        }}
                        title="Missing IP Number / விடுபட்ட IP எண்கள்"
                      >
                        <span>⚠️</span>
                        <span>MISSING IP NUMBER (விடுபட்ட IP எண்கள்)</span>
                        {missingIpData && missingIpData.totalMissingIpNumbers > 0 && (
                          <span style={{ backgroundColor: '#dc2626', color: '#ffffff', borderRadius: '10px', padding: '0px 5px', fontSize: '10px', fontWeight: '800' }}>
                            {missingIpData.totalMissingIpNumbers}
                          </span>
                        )}
                      </button>
                      <button onClick={generateActiveReportPDF} className="btn btn-primary" style={{ backgroundColor: '#2563eb', borderColor: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.75rem', height: '29px', fontSize: '0.82rem', borderRadius: '5px', opacity: 1 }}>
                        📄 PDF Report (A4)
                      </button>
                      <button onClick={downloadActiveAsExcel} className="btn btn-primary" style={{ backgroundColor: '#107c41', borderColor: '#107c41', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.75rem', height: '29px', fontSize: '0.82rem', borderRadius: '5px', opacity: 1 }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg> Download Excel
                      </button>
                    </div>
                  </div>

                  <DragScrollContainer>
                    <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f0fdf4', borderBottom: '2px solid #86efac' }}>
                          <th style={{ padding: '0.4rem 0.5rem', width: '50px', textAlign: 'center', fontWeight: 'bold', color: '#166534', fontSize: '0.82rem' }}>Sl.No</th>
                          {renderSortTh('Patient ID', activePatientsSort, handleSortActivePatients, { padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          {renderSortTh('Name', activePatientsSort, handleSortActivePatients, { padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          {renderSortTh('Age', activePatientsSort, handleSortActivePatients, { padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          {renderSortTh('Gender', activePatientsSort, handleSortActivePatients, { padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          {renderSortTh('Case Type', activePatientsSort, handleSortActivePatients, { padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          {renderSortTh('Admission Date', activePatientsSort, handleSortActivePatients, { backgroundColor: '#dcfce7', color: '#166534', fontWeight: '800', padding: '0.4rem 0.55rem', fontSize: '0.82rem' })}
                          <th style={{ padding: '0.4rem 0.55rem', fontWeight: 'bold', color: '#15803d', textAlign: 'center', fontSize: '0.82rem' }}>Full Details</th>
                          <th style={{ padding: '0.4rem 0.55rem', width: '75px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.82rem' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingActivePatients ? (
                          <tr>
                            <td colSpan={26} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', fontSize: '0.85rem' }}>
                              Loading active patients...
                            </td>
                          </tr>
                        ) : sortedFilteredActivePatients.length === 0 ? (
                          <tr>
                            <td colSpan={26} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b', fontSize: '0.85rem' }}>
                              No active patients found.
                            </td>
                          </tr>
                        ) : (
                          sortedFilteredActivePatients
                          .slice(activePatientsPage * (rowsPerPage || 50), (activePatientsPage + 1) * (rowsPerPage || 50))
                          .map((patient, pIdx) => {
                            const slNo = sortedFilteredActivePatients.length - (activePatientsPage * (rowsPerPage || 50) + pIdx);
                            return (
                              <React.Fragment key={patient.id || patient.patientId}>
                                <tr key={patient.id} style={{ borderBottom: '1px solid var(--border-color)', height: '32px' }}>
                                  <td style={{ padding: '0.35rem 0.4rem', fontWeight: '700', color: '#64748b', textAlign: 'center', backgroundColor: '#f8fafc', fontSize: '0.82rem' }}>
                                    {slNo}
                                  </td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontWeight: '700', color: '#16a34a', fontFamily: 'monospace', fontSize: '0.82rem' }}>{patient.patientId || 'N/A'}</td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontWeight: '600', fontSize: '0.82rem' }}>{patient.patientName}</td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontSize: '0.82rem' }}>{patient.age}</td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontSize: '0.82rem' }}>{patient.gender || 'N/A'}</td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontSize: '0.82rem' }}>{patient.caseType || 'N/A'}</td>
                                  <td style={{ padding: '0.35rem 0.55rem', fontWeight: '800', color: '#166534', backgroundColor: '#f0fdf4', fontSize: '0.82rem' }}>{formatDateDDMMYYYY(patient.admissionDate)}</td>
                                  <td style={{ padding: '0.25rem 0.55rem', textAlign: 'center' }}>
                                    <button
                                      type="button"
                                      onClick={() => openPatientFullDetailsModal(patient)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.25rem',
                                        backgroundColor: '#2563eb',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '4px',
                                        padding: '0.2rem 0.55rem',
                                        fontWeight: '700',
                                        fontSize: '0.78rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 1px 2px rgba(37, 99, 235, 0.25)'
                                      }}
                                      title="Click to view complete patient details in popup"
                                    >
                                      📄 Full Details
                                    </button>
                                  </td>
                                  <td style={{ padding: '0.25rem 0.4rem', textAlign: 'center' }}>
                                    <button onClick={() => handleEditClick(patient)} style={{ padding: '0.2rem 0.55rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600' }}>Edit</button>
                                  </td>
                                </tr>
                              </React.Fragment>
                            );
                          })
                      )}
                      </tbody>
                    </table>
                  </DragScrollContainer>
                  {activePatients.length > 0 && (
                    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem', marginBottom: '0.5rem', padding: '0.35rem 0.75rem', backgroundColor: '#f8fafc', borderRadius: '5px', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button 
                          onClick={() => setActivePatientsPage(prev => Math.max(prev - 1, 0))} 
                          disabled={activePatientsPage === 0}
                          style={{ padding: '0.25rem 0.75rem', height: '28px', backgroundColor: activePatientsPage === 0 ? '#f1f5f9' : '#e2e8f0', color: activePatientsPage === 0 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', fontWeight: 'bold', cursor: activePatientsPage === 0 ? 'not-allowed' : 'pointer', fontSize: '0.8rem' }}
                        >
                          Previous
                        </button>
                        <button 
                          onClick={() => setActivePatientsPage(prev => Math.min(prev + 1, activePatientsTotalPages - 1))} 
                          disabled={activePatientsPage >= activePatientsTotalPages - 1}
                          style={{ padding: '0.25rem 0.75rem', height: '28px', backgroundColor: activePatientsPage >= activePatientsTotalPages - 1 ? '#f1f5f9' : '#e2e8f0', color: activePatientsPage >= activePatientsTotalPages - 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '4px', fontWeight: 'bold', cursor: activePatientsPage >= activePatientsTotalPages - 1 ? 'not-allowed' : 'pointer', fontSize: '0.8rem' }}
                        >
                          Next
                        </button>
                      </div>
                      <span style={{ color: '#475569', fontWeight: '600', fontSize: '0.82rem' }}>
                        Page {activePatientsPage + 1} of {activePatientsTotalPages || 1}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <label style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                        <select 
                          value={rowsPerPage} 
                          onChange={(e) => { 
                            setRowsPerPage(Number(e.target.value)); 
                            setPatientsPage(0); setActivePatientsPage(0); setDischargePage(0); setRecordMovementPage(0); setDestinationPage(0);
                          }}
                          style={{ padding: '0.2rem 0.35rem', height: '28px', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer', fontSize: '0.8rem' }}
                        >
                          <option value={10}>10 (Load Less)</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                          <option value={500}>500</option>
                          <option value={10000}>All</option>
                        </select>
                      </div>
                    </div>
                  )}

                      {/* Active Patient List Filter Success Banner (Image 32 AFTER Match) */}
                      <div style={{
                        marginTop: '1.25rem',
                        padding: '0.75rem 1.25rem',
                        backgroundColor: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        fontSize: '0.85rem',
                        color: '#166534',
                        fontWeight: '600'
                      }}>
                        <span style={{
                          backgroundColor: '#16a34a',
                          color: 'white',
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.75rem',
                          fontWeight: '900',
                          flexShrink: 0
                        }}>✓</span>
                        <div>
                          <strong>Filter Applied:</strong> Showing only <strong>ACTIVE</strong> status records. Discharged completed records are removed from Active Patient List. List is clean, accurate and easy to manage.
                        </div>
                      </div>
                </>
              )}

              {/* ========================================================================= */}
              {/* TEMPORARY ACTIVE PATIENTS MODULE (தற்காலிக உள்நோயாளிகள்)                   */}
              {/* ========================================================================= */}
              {activeTab === 'TEMPORARY_ACTIVE_PATIENTS' && (
                <>
                  {/* Top Navigation Toolbar for Temporary Active Patients */}
                  <div className="records-range-toolbar" style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #fde68a',
                    borderRadius: '8px',
                    padding: '1rem',
                    marginBottom: '1rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    {/* Row 1: Range Dropdown, Navigation Arrows, Pagination Numbers, Go To Page */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}>
                      {/* Left: Range Dropdown */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <label style={{ fontWeight: '700', fontSize: '0.9rem', color: '#92400e', whiteSpace: 'nowrap' }}>
                          Select IP Number Range:
                        </label>
                        <select
                          value={selectedTemporaryIpRange ? selectedTemporaryIpRange.from : 0}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val === 0) {
                              setSelectedTemporaryIpRange({ from: 0, to: 999999, label: 'All Ranges (அனைத்து Ranges)' });
                            } else {
                              const found = availableIpRanges.find(r => r.from === val);
                              if (found) setSelectedTemporaryIpRange(found);
                            }
                            setTemporaryActivePatientsPage(0);
                            setTempRangeGoToPage('1');
                          }}
                          style={{
                            padding: '0.5rem 0.85rem',
                            borderRadius: '6px',
                            border: '2px solid #d97706',
                            backgroundColor: '#fffbeb',
                            color: '#92400e',
                            fontWeight: '700',
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            outline: 'none'
                          }}
                        >
                          <option value={0}>All Ranges (அனைத்து Ranges - {filteredTemporaryActivePatients.length} Patients)</option>
                          {[...availableIpRanges].reverse().map(r => (
                            <option key={r.from} value={r.from}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Center / Navigation Arrows & Controls */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setTemporaryActivePatientsPage(prev => Math.max(prev - 1, 0))}
                          disabled={temporaryActivePatientsPage === 0}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: temporaryActivePatientsPage === 0 ? '#f1f5f9' : '#ffffff',
                            color: temporaryActivePatientsPage === 0 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: temporaryActivePatientsPage === 0 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          ← Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setTemporaryActivePatientsPage(prev => Math.min(prev + 1, Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1))}
                          disabled={temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? '#f1f5f9' : '#ffffff',
                            color: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          Forward →
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Top"
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Bottom"
                        >
                          ↓ Down
                        </button>
                      </div>

                      {/* Right: Go to page */}
                      <form onSubmit={(e) => {
                        e.preventDefault();
                        const maxP = Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) || 1;
                        const pNum = parseInt(tempRangeGoToPage, 10);
                        if (!isNaN(pNum) && pNum >= 1 && pNum <= maxP) {
                          setTemporaryActivePatientsPage(pNum - 1);
                        }
                      }} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: '600' }}>Go to page:</span>
                        <input
                          type="number"
                          min="1"
                          max={Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) || 1}
                          value={tempRangeGoToPage}
                          onChange={(e) => setTempRangeGoToPage(e.target.value)}
                          style={{
                            width: '55px',
                            padding: '0.35rem 0.4rem',
                            borderRadius: '4px',
                            border: '1px solid #cbd5e1',
                            textAlign: 'center',
                            fontSize: '0.85rem'
                          }}
                        />
                        <button
                          type="submit"
                          style={{
                            padding: '0.35rem 0.75rem',
                            backgroundColor: '#d97706',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            fontSize: '0.85rem'
                          }}
                        >
                          Go
                        </button>
                      </form>
                    </div>

                    {/* Row 2: Search Input & Action Buttons */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      borderTop: '1px solid #fef3c7',
                      paddingTop: '0.75rem'
                    }}>
                      <div style={{ flexGrow: 1, minWidth: '280px' }}>
                        <input
                          type="text"
                          placeholder="Search in Temporary Active Patients (ID, Name, Ward, Case Type, Address)..."
                          value={temporaryActiveQuery}
                          onChange={(e) => {
                            setTemporaryActiveQuery(e.target.value);
                            setTemporaryActivePatientsPage(0);
                          }}
                          className="search-input"
                          style={{
                            width: '100%',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.9rem',
                            backgroundColor: '#ffffff'
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setActiveTab('ACTIVE_PATIENTS')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            backgroundColor: '#16a34a',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.55rem 1rem',
                            fontWeight: '700',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                          }}
                        >
                          <span>← Back to Active Patients</span>
                        </button>

                        <button 
                          type="button"
                          className="btn"
                          onClick={() => handleOpenDuplicateSearch('TEMPORARY_ACTIVE_PATIENTS')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            backgroundColor: '#4f46e5',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.55rem 1rem',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(79, 70, 229, 0.25)'
                          }}
                          title="Duplicate Search in Temporary Active Patients"
                        >
                          <Copy size={18} />
                          <span>Duplicate Search</span>
                        </button>

                        <button 
                          type="button"
                          className="btn no-print"
                          onClick={handleOpenMissingIpModal}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            backgroundColor: '#ffff00',
                            color: '#991b1b',
                            border: '2px solid #eab308',
                            borderRadius: '6px',
                            padding: '0.55rem 1rem',
                            fontWeight: '700',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(234, 179, 8, 0.35)'
                          }}
                          title="Missing IP Number / விடுபட்ட IP எண்கள்"
                        >
                          <span>⚠️</span>
                          <span>MISSING IP NUMBER</span>
                        </button>

                        <button onClick={generateTemporaryActiveReportPDF} className="btn btn-primary" style={{ backgroundColor: '#2563eb', borderColor: '#2563eb', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 1 }}>
                          📄 PDF Report (A4)
                        </button>
                        <button onClick={downloadTemporaryActiveAsExcel} className="btn btn-primary" style={{ backgroundColor: '#107c41', borderColor: '#107c41', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 1 }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg> Download Excel
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* RESTORED STATS & WARD FILTER UI FOR TEMPORARY ACTIVE */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fffbeb', padding: '1rem', borderRadius: '4px', marginBottom: '1rem', border: '1px solid #fde68a', flexWrap: 'wrap', gap: '1rem' }}>
                    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem' }}>Male</span>
                        <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{getTemporaryActiveStats().maleCount}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem' }}>Female</span>
                        <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{getTemporaryActiveStats().femaleCount}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem' }}>Male child</span>
                        <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{getTemporaryActiveStats().maleChildCount}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem' }}>Female child</span>
                        <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{getTemporaryActiveStats().femaleChildCount}</span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '4px' }}>Ward Name</span>
                        <select value={temporaryActiveReportWard} onChange={(e) => setTemporaryActiveReportWard(e.target.value)} style={{ padding: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none' }}>
                            <option value="">All Wards</option>
                            {ALLOWED_WARDS.map(w => <option key={w} value={w}>{w}</option>)}
                          </select>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '4px' }}>Period From</span>
                        <input type="date" value={temporaryActiveReportDateFrom} onChange={(e) => setTemporaryActiveReportDateFrom(e.target.value)} style={{ padding: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none' }} />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '4px' }}>To</span>
                        <input type="date" value={temporaryActiveReportDateTo} onChange={(e) => setTemporaryActiveReportDateTo(e.target.value)} style={{ padding: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '4px', outline: 'none' }} />
                      </div>
                    </div>
                  </div>

                  {/* Information Banner */}
                  <div style={{
                    marginBottom: '1rem',
                    padding: '0.85rem 1.25rem',
                    backgroundColor: '#fffbeb',
                    border: '1.5px solid #fde68a',
                    borderRadius: '0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    fontSize: '0.88rem',
                    color: '#92400e',
                    fontWeight: '600'
                  }}>
                    <span style={{ fontSize: '1.25rem' }}>ℹ️</span>
                    <div>
                      <strong>தற்காலிக உள்நோயாளிகள் பட்டியல் (Temporary Active Patients):</strong> இந்த பட்டியலில் மொத்தம் <strong>{sortedFilteredTemporaryActivePatients.length}</strong> நோயாளிகளின் விவரங்கள் உள்ளன. எந்த Database தகவலும் நீக்கப்படவில்லை (No Data Loss). தேவைப்படும் போது <strong>"Active-க்கு மாற்று"</strong> பொத்தானை கிளிக் செய்து நேரடி Active Patient பட்டியலுக்கு நகர்த்திக்கொள்ளலாம் அல்லது <strong>"Discharge"</strong> செய்யலாம்.
                    </div>
                  </div>

                  {/* Temporary Active Patients Table */}
                  <DragScrollContainer>
                    <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#fef3c7', borderBottom: '2px solid #fde68a' }}>
                          <th style={{ padding: '1rem', width: '70px', textAlign: 'center', fontWeight: 'bold', color: '#92400e' }}>Sl.No</th>
                          {renderSortTh('Patient ID', temporaryActivePatientsSort, handleSortTemporaryActivePatients)}
                          {renderSortTh('Name', temporaryActivePatientsSort, handleSortTemporaryActivePatients)}
                          {renderSortTh('Age', temporaryActivePatientsSort, handleSortTemporaryActivePatients)}
                          {renderSortTh('Gender', temporaryActivePatientsSort, handleSortTemporaryActivePatients)}
                          {renderSortTh('Case Type', temporaryActivePatientsSort, handleSortTemporaryActivePatients)}
                          {renderSortTh('Admission Date', temporaryActivePatientsSort, handleSortTemporaryActivePatients, { backgroundColor: '#fef3c7', color: '#92400e', fontWeight: '800' })}
                          <th style={{ padding: '1rem', fontWeight: 'bold', color: '#b45309', textAlign: 'center' }}>Full Details</th>
                          <th style={{ padding: '1rem', width: '240px', textAlign: 'center', fontWeight: 'bold' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedFilteredTemporaryActivePatients.length === 0 ? (
                          <tr>
                            <td colSpan={17} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b', fontSize: '1rem' }}>
                              No temporary active patients found matching filter.
                            </td>
                          </tr>
                        ) : (
                          sortedFilteredTemporaryActivePatients
                            .slice(temporaryActivePatientsPage * (rowsPerPage || 50), (temporaryActivePatientsPage + 1) * (rowsPerPage || 50))
                            .map((patient, pIdx) => {
                              const slNo = sortedFilteredTemporaryActivePatients.length - (temporaryActivePatientsPage * (rowsPerPage || 50) + pIdx);
                              return (
                                <React.Fragment key={patient.id || patient.patientId}>
                                  <tr key={patient.id || patient.patientId} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ padding: '1rem', fontWeight: '700', color: '#64748b', textAlign: 'center', backgroundColor: '#fffbeb' }}>
                                      {slNo}
                                    </td>
                                    <td style={{ padding: '1rem', fontWeight: '700', color: '#b45309', fontFamily: 'monospace' }}>{patient.patientId || 'N/A'}</td>
                                    <td style={{ padding: '1rem', fontWeight: '600' }}>{patient.patientName}</td>
                                    <td style={{ padding: '1rem' }}>{patient.age}</td>
                                    <td style={{ padding: '1rem' }}>{patient.gender || 'N/A'}</td>
                                    <td style={{ padding: '1rem' }}>{patient.caseType || 'N/A'}</td>
                                    <td style={{ padding: '1rem', fontWeight: '800', color: '#92400e', backgroundColor: '#fffbeb' }}>{formatDateDDMMYYYY(patient.admissionDate)}</td>
                                    <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                                      <button
                                        type="button"
                                        onClick={() => openPatientFullDetailsModal(patient)}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem',
                                          backgroundColor: '#2563eb',
                                          color: '#ffffff',
                                          border: 'none',
                                          borderRadius: '6px',
                                          padding: '0.4rem 0.85rem',
                                          fontWeight: '700',
                                          fontSize: '0.84rem',
                                          cursor: 'pointer',
                                          boxShadow: '0 1px 3px rgba(37, 99, 235, 0.3)'
                                        }}
                                        title="Click to view complete patient details in popup"
                                      >
                                        📄 Full Details
                                      </button>
                                    </td>
                                    <td style={{ padding: '0.5rem', textAlign: 'center', display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                                      <button
                                        onClick={() => handleEditClick(patient)}
                                        style={{ padding: '0.35rem 0.65rem', backgroundColor: 'var(--primary)', color: 'white', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}
                                        title="Edit Patient Details"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        onClick={() => handlePromoteToActive(patient.patientId || patient.customPatientId)}
                                        style={{ padding: '0.35rem 0.65rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}
                                        title="Move to Active Patients"
                                      >
                                        Active-க்கு மாற்று
                                      </button>
                                      <Link
                                        to={`/discharge?patientId=${encodeURIComponent(patient.patientId || patient.customPatientId || '')}`}
                                        style={{ padding: '0.35rem 0.65rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', textDecoration: 'none', fontSize: '0.8rem', fontWeight: '600' }}
                                        title="Discharge Patient"
                                      >
                                        Discharge
                                      </Link>
                                    </td>
                                  </tr>
                                </React.Fragment>
                              );
                            })
                        )}
                      </tbody>
                    </table>
                  </DragScrollContainer>

                  {/* Pagination for Temporary Active */}
                  {sortedFilteredTemporaryActivePatients.length > 0 && (
                    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <button 
                          onClick={() => setTemporaryActivePatientsPage(prev => Math.max(prev - 1, 0))} 
                          disabled={temporaryActivePatientsPage === 0}
                          style={{ padding: '0.5rem 1.25rem', backgroundColor: temporaryActivePatientsPage === 0 ? '#f1f5f9' : '#e2e8f0', color: temporaryActivePatientsPage === 0 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: temporaryActivePatientsPage === 0 ? 'not-allowed' : 'pointer' }}
                        >
                          Previous
                        </button>
                        <button 
                          onClick={() => setTemporaryActivePatientsPage(prev => Math.min(prev + 1, Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1))} 
                          disabled={temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1}
                          style={{ padding: '0.5rem 1.25rem', backgroundColor: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? '#f1f5f9' : '#e2e8f0', color: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: temporaryActivePatientsPage >= Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) - 1 ? 'not-allowed' : 'pointer' }}
                        >
                          Next
                        </button>
                      </div>
                      <span style={{ color: '#475569', fontWeight: '500' }}>
                        Page {temporaryActivePatientsPage + 1} of {Math.ceil(sortedFilteredTemporaryActivePatients.length / (rowsPerPage || 50)) || 1} ({sortedFilteredTemporaryActivePatients.length} total records)
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                        <select 
                          value={rowsPerPage} 
                          onChange={(e) => { 
                            setRowsPerPage(Number(e.target.value)); 
                            setTemporaryActivePatientsPage(0);
                          }}
                          style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                        >
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                          <option value={500}>500</option>
                          <option value={10000}>All</option>
                        </select>
                      </div>
                    </div>
                  )}
                </>
              )}


              {activeTab === 'DISCHARGE_RECORDS' && (
                <>
                  
                  {/* Top Navigation Toolbar for Discharge Records */}
                  <div className="records-range-toolbar" style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '1rem',
                    marginBottom: '1rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <label style={{ fontWeight: '700', fontSize: '0.9rem', color: '#1e40af', whiteSpace: 'nowrap' }}>
                          Select IP / Discharge Range:
                        </label>
                        <select
                          value={selectedDischargeIpRange ? selectedDischargeIpRange.from : 0}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (val === 0) {
                              setSelectedDischargeIpRange({ from: 0, to: 999999, label: 'All Ranges (அனைத்து Ranges)' });
                            } else {
                              const found = availableIpRanges.find(r => r.from === val);
                              if (found) setSelectedDischargeIpRange(found);
                            }
                            setDischargePage(0);
                            setDischargeRangeGoToPage('1');
                          }}
                          style={{
                            padding: '0.5rem 0.85rem',
                            borderRadius: '6px',
                            border: '2px solid #3b82f6',
                            backgroundColor: '#eff6ff',
                            color: '#1e40af',
                            fontWeight: '700',
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            outline: 'none'
                          }}
                        >
                          <option value={0}>All Ranges (அனைத்து Discharge பதிவுகள்)</option>
                          {[...availableIpRanges].reverse().map(r => (
                            <option key={r.from} value={r.from}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => handleDischargePrevPage()}
                          disabled={dischargePage === 0}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: dischargePage === 0 ? '#f1f5f9' : '#ffffff',
                            color: dischargePage === 0 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: dischargePage === 0 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          ← Back
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDischargeNextPage()}
                          disabled={dischargePage >= dischargeTotalPages - 1}
                          style={{
                            padding: '0.45rem 0.85rem',
                            backgroundColor: dischargePage >= dischargeTotalPages - 1 ? '#f1f5f9' : '#ffffff',
                            color: dischargePage >= dischargeTotalPages - 1 ? '#94a3b8' : '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: dischargePage >= dischargeTotalPages - 1 ? 'not-allowed' : 'pointer'
                          }}
                        >
                          Forward →
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Top"
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#ffffff',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            fontWeight: '600',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                          }}
                          title="Scroll to Bottom"
                        >
                          ↓ Down
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <button onClick={generateDischargeReportPDF} className="btn btn-primary" style={{ backgroundColor: '#2563eb', borderColor: '#2563eb', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 1, padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
                          📄 PDF Report (A4)
                        </button>
                      </div>
                    </div>
                  </div>

                  {dischargeLoadingFirst50 ? (
                    <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', backgroundColor: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0', margin: '1rem 0' }}>
                      <div style={{ display: 'inline-block', width: '36px', height: '36px', border: '3px solid #e2e8f0', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }}></div>
                      <p style={{ fontWeight: '700', color: '#1e40af', fontSize: '1.15rem', margin: '0 0 0.35rem 0' }}>
                        முதல் 50 பதிவுகள் Loading...
                      </p>
                      <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Loading first 50 records from server...</span>
                    </div>
                  ) : filteredDischargeRecords.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0', margin: '1rem 0' }}>
                      <p style={{ fontWeight: '600', color: '#64748b', fontSize: '1rem', margin: 0 }}>No discharge records found.</p>
                    </div>
                  ) : (
                    <>
                      {dischargeBatchLoading && !dischargeLoadingFirst50 && (
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          backgroundColor: '#eff6ff', 
                          border: '1px solid #bfdbfe', 
                          borderRadius: '0.5rem', 
                          padding: '0.6rem 1rem', 
                          marginBottom: '1rem',
                          gap: '0.75rem'
                        }}>
                          <div style={{ width: '18px', height: '18px', border: '2px solid #bfdbfe', borderTop: '2px solid #2563eb', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                          <span style={{ fontWeight: '600', color: '#1e40af', fontSize: '0.9rem' }}>
                            அடுத்த 50 பதிவுகள் Load ஆகிறது... (காட்டப்படுவது: {sortedFilteredDischargeRecords.length} / மொத்தம்: {dischargeTotalElements})
                          </span>
                        </div>
                      )}

                      {!dischargeBatchLoading && !dischargeLoadingFirst50 && dischargeLoadedCount > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '0.5rem', padding: '0.45rem 0.85rem', marginBottom: '1rem', fontSize: '0.825rem', color: '#166534', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <span>✓ காட்டப்படுவது: <strong>{sortedFilteredDischargeRecords.length}</strong> / மொத்தம்: <strong>{dischargeTotalElements || dischargeLoadedCount}</strong> பதிவுகள் (பக்கம் {dischargePage + 1} / {dischargeTotalPages || 1})</span>
                          <span style={{ color: '#15803d', fontStyle: 'italic' }}>50 பதிவுகள் வீதம் Pagination முறையில் பெறப்பட்டது (Duplicate பதிவுகள் நீக்கப்பட்டு Latest மட்டும் காட்டப்படுகிறது)</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                        {selectedDischargeIds.size > 0 ? (
                          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', backgroundColor: '#fffbeb', padding: '0.75rem 1rem', borderRadius: '0.5rem', border: '1px solid #fde68a', flexGrow: 1 }}>
                            <span style={{ fontWeight: '600', color: '#b45309' }}>{selectedDischargeIds.size} record(s) selected</span>
                            <button
                              onClick={handleBulkUndo}
                              
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', fontWeight: 'bold', cursor: 'pointer' }}
                            >
                              {isUndoing ? 'Processing...' : '↩ Undo Discharge'}
                            </button>
                            <button
                              onClick={() => setSelectedDischargeIds(new Set())}
                              style={{ padding: '0.5rem 1rem', backgroundColor: 'transparent', color: '#b45309', border: '1px solid #fde68a', borderRadius: '0.25rem', fontWeight: 'bold', cursor: 'pointer' }}
                            >
                              ✕ Clear
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexGrow: 1 }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e40af', backgroundColor: '#eff6ff', padding: '0.4rem 0.75rem', borderRadius: '6px', border: '1px solid #bfdbfe' }}>
                              வரிசை: <strong>{activeDuplicateFilter ? `${activeDuplicateFilter.column} (Duplicate)` : dischargeSort.column}</strong> ({activeDuplicateFilter || dischargeSort.direction === 'desc' ? 'இறங்கு வரிசை Z-A, 10,9,8,7,6...' : 'ஏறு வரிசை A-Z, 1,2,3,4,5...'})
                            </span>
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button 
                            type="button"
                            className="btn"
                            onClick={() => handleOpenDuplicateSearch('DISCHARGE_RECORDS')}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              backgroundColor: '#4f46e5',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '0.55rem 1rem',
                              fontWeight: '600',
                              fontSize: '0.9rem',
                              cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(79, 70, 229, 0.25)'
                            }}
                            title="Duplicate Search in Discharge Records"
                          >
                            <Copy size={18} />
                            <span>Duplicate Search</span>
                          </button>
                          <button onClick={downloadDischargeAsExcel}  className="btn btn-primary" style={{ backgroundColor: '#107c41', borderColor: '#107c41', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 1 }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg> Download Excel
                          </button>
                        </div>
                      </div>

                      <DragScrollContainer>
                        <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid var(--border-color)' }}>
                              <th style={{ padding: '1rem', width: '40px' }}>
                                <input
                                  type="checkbox"
                                  checked={sortedFilteredDischargeRecords.length > 0 && selectedDischargeIds.size === sortedFilteredDischargeRecords.length}
                                  onChange={handleSelectAllDischarge}
                                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                />
                              </th>
                              <th style={{ padding: '1rem', width: '70px', textAlign: 'center', fontWeight: 'bold', color: '#1e3a8a' }}>Sl.No</th>
                              <th style={{ padding: '1rem', fontWeight: 'bold', color: '#1e40af', textAlign: 'center' }}>Full Details</th>
                              {renderSortTh('Discharge Number', dischargeSort, handleSortDischarge)}
                              <th style={{ padding: '1rem' }}>Record Room Status</th>
                              <th style={{ padding: '1rem' }}>Status / Remark</th>
                              {renderSortTh('Patient ID', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Name', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Age', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Gender', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Case Type', dischargeSort, handleSortDischarge)}
                              {renderSortTh('AR No', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Admission Date', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Discharge Date', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Discharge Time', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Discharge Type', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Discharge Ward', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Mobile', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Aadhar No', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Occupation', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Income', dischargeSort, handleSortDischarge)}
                              {renderSortTh("Mother's Admission IP No", dischargeSort, handleSortDischarge)}
                              {renderSortTh('Baby Gender', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Date of Birth', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Time of Birth', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Birth Weight (Kg)', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Length (cm)', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Head Circumference (cm)', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Delivery Type', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Place of Birth', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Address', dischargeSort, handleSortDischarge)}
                              {renderSortTh('Summary', dischargeSort, handleSortDischarge, { minWidth: '200px' })}
                            </tr>
                          </thead>
                          <tbody>
                            {sortedFilteredDischargeRecords.map((record, i) => {
                              const patientActiveMvs = activeMovements.filter(m => m.dischargeEntry?.id === record.id);
                              const activeMv = patientActiveMvs.length > 0 
                                ? [...patientActiveMvs].sort((a, b) => new Date(a.issueDate) - new Date(b.issueDate))[0]
                                : null;
                              
                              let rowBg = 'transparent';
                              let pendingDays = 0;
                              let statusText = '';
                              
                              if (activeMv) {
                                pendingDays = calculatePendingDays(activeMv.issueDate);
                                const types = patientActiveMvs.map(m => m.recordType).join(', ');
                                if (pendingDays >= 1 && pendingDays <= 4) {
                                  rowBg = '#ffedd5'; // Light Orange
                                  statusText = `Pending (${types}): ${pendingDays} Days`;
                                } else if (pendingDays >= 5) {
                                  rowBg = '#fee2e2'; // Light Red
                                  statusText = `Pending (${types}): ${pendingDays} Days`;
                                } else {
                                  rowBg = '#eff6ff'; // Light Blue (Issued Today)
                                  statusText = `Issued (${types}) (Today)`;
                                }
                              } else {
                                const receivedMvs = recordMovements.filter(m => m.dischargeEntry?.id === record.id && m.status === 'RECEIVED');
                                if (receivedMvs.length > 0) {
                                  const types = [...new Set(receivedMvs.map(m => m.recordType))].join(', ');
                                  statusText = `Received (${types})`;
                                }
                              }

                              const isSelected = selectedDischargeIds.has(record.customPatientId || (record.patient && record.patient.patientId));
                              const finalBg = isSelected ? '#fef3c7' : rowBg;

                              return (
                                <tr key={i} style={{ borderBottom: '1px solid var(--border-color)', backgroundColor: finalBg }}>
                                  <td style={{ padding: '1rem' }}>
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => handleSelectDischarge(record.customPatientId || (record.patient && record.patient.patientId))}
                                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                    />
                                  </td>
                                  <td style={{ padding: '1rem', fontWeight: '700', color: '#64748b', textAlign: 'center', backgroundColor: '#f8fafc' }}>
                                    {(dischargeTotalElements || sortedFilteredDischargeRecords.length) - (dischargePage * (rowsPerPage || 50) + i)}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', textAlign: 'center' }}>
                                    <button
                                      type="button"
                                      onClick={() => openPatientFullDetailsModal(record.patient || record)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem',
                                        backgroundColor: '#2563eb',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        padding: '0.4rem 0.85rem',
                                        fontWeight: '700',
                                        fontSize: '0.84rem',
                                        cursor: 'pointer',
                                        boxShadow: '0 1px 3px rgba(37, 99, 235, 0.3)'
                                      }}
                                      title="Click to view complete patient details in popup"
                                    >
                                      📄 Full Details
                                    </button>
                                  </td>
                                  <td style={{ padding: '1rem', fontWeight: 'bold', color: 'var(--primary-color)' }}>{record.dischargeNumber || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>
                                    {statusText ? (
                                      <span style={{ 
                                        padding: '0.25rem 0.5rem', 
                                        borderRadius: '0.25rem', 
                                        fontSize: '0.8rem', 
                                        fontWeight: 'bold',
                                        backgroundColor: activeMv ? (pendingDays >= 5 ? '#ef4444' : (pendingDays >= 1 ? '#f97316' : '#3b82f6')) : '#10b981',
                                        color: 'white'
                                      }}>
                                        {statusText}
                                      </span>
                                    ) : (
                                      <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '0.85rem' }}>In Store</span>
                                    )}
                                  </td>
                                  <td style={{ padding: '1rem' }}>
                                    {record.dischargeNumber && record.dischargeNumber.includes('-Re admitted') ? (
                                      <span style={{ color: '#dc2626', fontWeight: 'bold', border: '1px solid #fee2e2', backgroundColor: '#fee2e2', padding: '2px 8px', borderRadius: '4px', fontSize: '0.8rem' }}>
                                        RE-ADMITTED
                                      </span>
                                    ) : (
                                      <span style={{ color: '#16a34a', fontWeight: 'bold', fontSize: '0.8rem' }}>ACTIVE DISCHARGE</span>
                                    )}
                                  </td>
                                  <td style={{ padding: '1rem' }}>{record.customPatientId || record.patient?.patientId}</td>
                                  <td style={{ padding: '1rem', fontWeight: '500' }}>{record.patientName || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.age || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.gender || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.caseType || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.arNo || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.admissionDate ? `${record.admissionDate} ${formatTime12Hour(record.admissionTime)}` : 'N/A'}</td>
                                  <td style={{ padding: '1rem', color: 'var(--primary)', fontWeight: 'bold' }}>{record.dischargeDate || 'N/A'}</td>
                                  <td style={{ padding: '1rem', color: 'var(--primary)', fontWeight: 'bold' }}>{formatTime12Hour(record.dischargeTime)}</td>
                                  <td style={{ padding: '1rem' }}>
                                    <span style={{ padding: '0.25rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.875rem', fontWeight: 'bold', backgroundColor: record.dischargeType === 'Death' ? '#fee2e2' : '#dcfce3', color: record.dischargeType === 'Death' ? '#ef4444' : '#16a34a' }}>
                                      {record.dischargeType}
                                    </span>
                                  </td>
                                  <td style={{ padding: '1rem' }}>{record.dischargeWard}</td>
                                  <td style={{ padding: '1rem' }}>{record.mobileNo || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.aadharNo || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.occupation || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.income || 'N/A'}</td>
                                  <td style={{ padding: '1rem' }}>{record.motherIpNo || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.isNewborn ? (record.gender || '—') : '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.dateOfBirth || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.timeOfBirth || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.birthWeight || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.babyLength || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.headCircumference || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.deliveryType || '—'}</td>
                                  <td style={{ padding: '1rem' }}>{record.placeOfBirth || '—'}</td>
                                  <td style={{ padding: '1rem', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={record.address}>{record.address || 'N/A'}</td>
                                  <td style={{ padding: '1rem', maxWidth: '300px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.85rem', color: record.summary ? '#1e293b' : '#94a3b8' }} title={record.summary || ''}>
                                    {record.summary ? (record.summary.length > 120 ? record.summary.substring(0, 120) + '…' : record.summary) : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </DragScrollContainer>
                      {/* PAGINATION & BATCH CONTROLS */}
                      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <button 
                            onClick={() => {
                              const newPage = Math.max(dischargePage - 1, 0);
                              setDischargePage(newPage);
                              fetchDischargeRecords(newPage, false);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }} 
                            disabled={dischargePage === 0 || loadingDischarges}
                            style={{ 
                              padding: '0.5rem 1.25rem', 
                              backgroundColor: dischargePage === 0 ? '#f1f5f9' : '#e2e8f0', 
                              color: dischargePage === 0 ? '#94a3b8' : '#334155', 
                              border: '1px solid #cbd5e1', 
                              borderRadius: '6px', 
                              fontWeight: 'bold', 
                              cursor: dischargePage === 0 ? 'not-allowed' : 'pointer' 
                            }}
                          >
                            Previous
                          </button>
                          <button 
                            onClick={() => {
                              const newPage = Math.min(dischargePage + 1, dischargeTotalPages - 1);
                              setDischargePage(newPage);
                              fetchDischargeRecords(newPage, false);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }} 
                            disabled={dischargePage >= dischargeTotalPages - 1 || loadingDischarges}
                            style={{ 
                              padding: '0.5rem 1.25rem', 
                              backgroundColor: dischargePage >= dischargeTotalPages - 1 ? '#f1f5f9' : '#e2e8f0', 
                              color: dischargePage >= dischargeTotalPages - 1 ? '#94a3b8' : '#334155', 
                              border: '1px solid #cbd5e1', 
                              borderRadius: '6px', 
                              fontWeight: 'bold', 
                              cursor: dischargePage >= dischargeTotalPages - 1 ? 'not-allowed' : 'pointer' 
                            }}
                          >
                            Next
                          </button>

                          {dischargePage < dischargeTotalPages - 1 && (
                            <button
                              onClick={() => {
                                const nextPage = dischargePage + 1;
                                setDischargePage(nextPage);
                                fetchDischargeRecords(nextPage, true);
                              }}
                              disabled={dischargeBatchLoading}
                              style={{
                                padding: '0.5rem 1rem',
                                backgroundColor: '#2563eb',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                fontWeight: 'bold',
                                cursor: dischargeBatchLoading ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem'
                              }}
                              title="தற்போதுள்ள பட்டியலோடு அடுத்த 50 பதிவுகளைச் சேர்க்கவும்"
                            >
                              {dischargeBatchLoading ? (
                                <>
                                  <div style={{ width: '14px', height: '14px', border: '2px solid #ffffff', borderTop: '2px solid transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                                  <span>Loading...</span>
                                </>
                              ) : (
                                <span>+ அடுத்த 50 பதிவுகளை ஏற்று (Load +50)</span>
                              )}
                            </button>
                          )}
                        </div>

                        <span style={{ color: '#475569', fontWeight: '600', fontSize: '0.9rem' }}>
                          பக்கம் {dischargePage + 1} / {dischargeTotalPages || 1} &nbsp;|&nbsp; காட்டப்படுவது: <strong>{sortedFilteredDischargeRecords.length}</strong> / மொத்தம்: <strong>{dischargeTotalElements}</strong> பதிவுகள்
                        </span>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                          <select 
                            value={rowsPerPage} 
                            onChange={(e) => { 
                              const sz = Number(e.target.value);
                              setRowsPerPage(sz); 
                              setDischargePage(0);
                              fetchDischargeRecords(0, false, appliedDischargeFilters);
                            }}
                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                          >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50 (Default)</option>
                            <option value={100}>100</option>
                            <option value={200}>200</option>
                          </select>
                        </div>
                      </div>

                    </>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'ADMISSION' && viewMode === 'SUCCESS' && (
            <div className="success-message">
              <CheckCircle2 size={48} className="success-icon" />
              <h3>Saved Successfully</h3>
              <p>Patient {submittedData?.patientName} has been securely registered to {submittedData?.wardName}.</p>
              <div className="success-actions" style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="btn btn-outline" onClick={handleUndoAdmission} style={{ borderColor: 'var(--danger-color)', color: 'var(--danger-color)' }}>Undo Admission</button>
                <button className="btn btn-outline" onClick={handleNewAdmission}>Start New Admission</button>
                <button className="btn btn-primary" onClick={() => { setPrintSinglePage(true); setViewMode('PRINT'); }}>View Patient Details / Print</button>
              </div>
            </div>
          )}

          {activeTab === 'RECORD_ISSUE_RECEIPT_REGISTER' && (() => {
            const activeIssuedEntryIds = new Set(activeMovements
              .filter(m => m.recordType === selectedRecordType)
              .map(m => m.dischargeEntry?.id));

            const matchSmartId = (customId, queryText) => {
              if (!customId) return false;
              const cid = customId.toLowerCase();
              const q = queryText.toLowerCase().trim();
              
              if (cid.includes(q)) return true;
              
              const cidParts = cid.split('-');
              const qParts = q.split('-');
              
              if (cidParts.length > 1) {
                const cidPrefix = cidParts[0];
                const cidSuffix = cidParts[1];
                
                if (qParts.length > 1) {
                  const qPrefix = qParts[0];
                  const qSuffix = qParts[1];
                  if (cidPrefix === qPrefix && parseInt(cidSuffix, 10) === parseInt(qSuffix, 10)) {
                    return true;
                  }
                } else {
                  if (q.length > 0 && parseInt(cidSuffix, 10) === parseInt(q, 10)) {
                    return true;
                  }
                }
              }
              return false;
            };

            const filteredDischargesForIssue = dischargeRecords.filter(record => {
              const isIssued = activeIssuedEntryIds.has(record.id);
              if (isIssued) return false;
              
              if (!searchIssueText) return true;
              
              const query = searchIssueText.toLowerCase().trim();
              const name = (record.patientName || '').toLowerCase();
              const num = (record.dischargeNumber || '').toLowerCase();
              
              const matchesName = name.includes(query);
              const matchesId = matchSmartId(record.customPatientId, query);
              const matchesNum = selectedRecordType === 'Case Sheet' ? false : num.includes(query);
              return matchesName || matchesId || matchesNum;
            });

            const filteredIssuedForReceive = activeMovements.filter(mv => {
              if (mv.recordType !== selectedRecordType) return false;
              
              if (!searchReceiveText) return true;
              
              const query = searchReceiveText.toLowerCase().trim();
              const name = (mv.dischargeEntry?.patientName || '').toLowerCase();
              const num = (mv.dischargeEntry?.dischargeNumber || '').toLowerCase();
              const rec = (mv.receiverName || '').toLowerCase();
              
              const matchesName = name.includes(query);
              const matchesId = matchSmartId(mv.dischargeEntry?.customPatientId, query);
              const matchesNum = selectedRecordType === 'Case Sheet' ? false : num.includes(query);
              const matchesRec = rec.includes(query);
              return matchesName || matchesId || matchesNum || matchesRec;
            });

            const handleSelectIssue = (id) => {
              const newSelected = new Set(selectedIssueIds);
              if (newSelected.has(id)) {
                newSelected.delete(id);
              } else {
                newSelected.add(id);
              }
              setSelectedIssueIds(newSelected);
            };

            const handleSelectAllIssue = (e) => {
              if (e.target.checked) {
                const ids = new Set(stagedIssueRecords.map(r => r.id));
                setSelectedIssueIds(ids);
              } else {
                setSelectedIssueIds(new Set());
              }
            };

            const handleIpSearchChange = (e) => {
              const text = e.target.value;
              setIpSearchInput(text);
              if (text.trim().length >= 1) {
                const query = text.toLowerCase().trim();
                const match = dischargeRecords.find(record => {
                  const isIssued = activeIssuedEntryIds.has(record.id);
                  if (isIssued) return false;
                  const isStaged = stagedIssueRecords.some(sr => sr.id === record.id);
                  if (isStaged) return false;
                  
                  const name = (record.patientName || '').toLowerCase();
                  const matchesName = name.includes(query);
                  const matchesId = matchSmartId(record.customPatientId, query);
                  return matchesName || matchesId;
                });
                setPreviewRecord(match || null);
              } else {
                setPreviewRecord(null);
              }
            };

            const handleAddStagedRecord = (e) => {
              if (e) e.preventDefault();
              if (previewRecord) {
                setStagedIssueRecords(prev => [...prev, previewRecord]);
                setIpSearchInput('');
                setPreviewRecord(null);
              }
            };

            const handleRemoveStagedRecord = (id) => {
              setStagedIssueRecords(prev => prev.filter(r => r.id !== id));
              const newSelected = new Set(selectedIssueIds);
              newSelected.delete(id);
              setSelectedIssueIds(newSelected);
            };

            const handleSelectReceive = (id) => {
              const newSelected = new Set(selectedReceiveIds);
              if (newSelected.has(id)) {
                newSelected.delete(id);
              } else {
                newSelected.add(id);
              }
              setSelectedReceiveIds(newSelected);
            };

            const handleSelectAllReceive = (e) => {
              if (e.target.checked) {
                const ids = new Set(filteredIssuedForReceive.map(m => m.dischargeEntry?.id).filter(Boolean));
                setSelectedReceiveIds(ids);
              } else {
                setSelectedReceiveIds(new Set());
              }
            };

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* Dashboard Summary Cards */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', width: '100%' }}>
                  <div style={{ flex: '1 1 200px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '150px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s', cursor: 'default' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: '#64748b' }}>Available Records</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#334155' }}>{loadingMovements ? '...' : recordSummary.availableRecords}</span>
                  </div>
                  <div style={{ flex: '1 1 200px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '150px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s', cursor: 'default' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: '#1d4ed8' }}>Issued Records</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1e40af' }}>{loadingMovements ? '...' : recordSummary.issuedRecords}</span>
                  </div>
                  <div style={{ flex: '1 1 200px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '150px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s', cursor: 'default' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: '#15803d' }}>Received Records</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#166534' }}>{loadingMovements ? '...' : recordSummary.receivedRecords}</span>
                  </div>
                  <div style={{ flex: '1 1 200px', backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '150px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s', cursor: 'default' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: '#c2410c' }}>Orange Alerts (1-4d)</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#ea580c' }}>{loadingMovements ? '...' : recordSummary.orangeRecords}</span>
                  </div>
                  <div style={{ flex: '1 1 200px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.5rem', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '150px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s', cursor: 'default' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: '500', color: '#b91c1c' }}>Red Alerts (5d+)</span>
                    <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#dc2626' }}>{loadingMovements ? '...' : recordSummary.redRecords}</span>
                  </div>
                </div>

                {/* Selector and Filter Section */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff', padding: '1rem 1.5rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <label style={{ fontWeight: '600', color: '#1e293b' }}>Select Record Type:</label>
                    <select 
                      value={selectedRecordType} 
                      onChange={e => {
                        setSelectedRecordType(e.target.value);
                        setSelectedIssueIds(new Set());
                        setSelectedReceiveIds(new Set());
                      }}
                      style={{ padding: '0.5rem 1rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: '#f8fafc', fontSize: '0.9rem', cursor: 'pointer', fontWeight: '500' }}
                    >
                      <option value="Case Sheet">Case Sheet</option>
                      <option value="AR Book">AR Book</option>
                      <option value="Birth Book">Birth Book</option>
                      <option value="Attendance Register">Attendance Register</option>
                      <option value="SR Book">SR Book</option>
                      <option value="Cash Book">Cash Book</option>
                      <option value="Salary Acquittance">Salary Acquittance</option>
                    </select>
                  </div>
                  {loadingMovements && <span style={{ color: 'var(--primary-color)', fontSize: '0.9rem', fontWeight: '500' }}>Refreshing register data...</span>}
                </div>

                {/* Split Issue & Receive Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem' }}>
                  {/* ISSUE SECTION */}
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '1.5rem', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                      <h3 style={{ margin: 0, color: '#1e40af', fontSize: '1.15rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        📁 ISSUE SECTION
                      </h3>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <label style={{ fontWeight: '500', fontSize: '0.875rem', color: '#475569' }}>Issue Date</label>
                      <input 
                        type="date" 
                        value={issueForm.issueDate}
                        onChange={e => setIssueForm({ ...issueForm, issueDate: e.target.value })}
                        style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: '#f8fafc' }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <label style={{ fontWeight: '500', fontSize: '0.875rem', color: '#475569' }}>Search Records - IP Number Entry Process</label>
                      <form onSubmit={handleAddStagedRecord} style={{ display: 'flex', gap: '0.5rem' }}>
                        <input 
                          type="text" 
                          placeholder="Enter IP No..."
                          value={ipSearchInput}
                          onChange={handleIpSearchChange}
                          style={{ flexGrow: 1, padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', outline: 'none' }}
                        />
                        <button 
                          type="button" 
                          onClick={handleAddStagedRecord}
                          
                          style={{ padding: '0.5rem 1rem', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '0.375rem', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                          Enter
                        </button>
                      </form>
                      
                      {previewRecord && (
                        <div style={{ padding: '1.25rem', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontFamily: 'monospace', fontSize: '0.95rem', color: '#1e293b' }}>
                          <div style={{ paddingBottom: '0.5rem', borderBottom: '1px dashed #cbd5e1', marginBottom: '0.5rem', fontWeight: 'bold' }}>
                            IP Number : {previewRecord.customPatientId}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0.25rem' }}>
                            <span>Name</span><span>: {previewRecord.patientName}</span>
                            <span>Father Name</span><span>: {previewRecord.motherName || (previewRecord.patient && previewRecord.patient.motherName) || 'N/A'}</span>
                            <span>Village</span><span>: {previewRecord.address || 'N/A'}</span>
                          </div>
                        </div>
                      )}
                      
                      {ipSearchInput.trim().length >= 1 && !previewRecord && (
                        <div style={{ padding: '0.75rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '0.375rem', color: '#b91c1c', fontSize: '0.85rem' }}>
                          No matching record found or already added/issued.
                        </div>
                      )}
                    </div>

                    {/* Staged entries list box */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontWeight: '600', fontSize: '0.875rem', color: '#1e293b' }}>Staged Records List ({stagedIssueRecords.length}):</label>
                        {stagedIssueRecords.length >= 1 && (
                          <button 
                            type="button" 
                            onClick={() => { setStagedIssueRecords([]); setSelectedIssueIds(new Set()); }}
                            style={{ fontSize: '0.75rem', color: '#ef4444', backgroundColor: 'transparent', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
                          >
                            Clear List
                          </button>
                        )}
                      </div>
                      
                      <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.375rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                          <thead style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0, borderBottom: '1px solid #e2e8f0', zIndex: 1 }}>
                            <tr>
                              <th style={{ padding: '0.5rem', width: '35px', textAlign: 'center' }}>
                                <input 
                                  type="checkbox"
                                  checked={stagedIssueRecords.length > 0 && selectedIssueIds.size === stagedIssueRecords.length}
                                  onChange={handleSelectAllIssue}
                                  style={{ cursor: 'pointer' }}
                                />
                              </th>
                              <th style={{ padding: '0.5rem', textAlign: 'center', width: '50px' }}>S.No</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>IP Number</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>Name</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>Father Name</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>Village</th>
                              <th style={{ padding: '0.5rem', textAlign: 'center', width: '60px' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {stagedIssueRecords.length === 0 ? (
                              <tr><td colSpan="7" style={{ padding: '1.5rem', textAlign: 'center', color: '#94a3b8' }}>Search an IP No above and click Enter to add records here.</td></tr>
                            ) : (
                              stagedIssueRecords.map((record, index) => (
                                <tr key={record.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: selectedIssueIds.has(record.id) ? '#fffbeb' : 'transparent' }}>
                                  <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                                    <input 
                                      type="checkbox"
                                      checked={selectedIssueIds.has(record.id)}
                                      onChange={() => handleSelectIssue(record.id)}
                                      style={{ cursor: 'pointer' }}
                                    />
                                  </td>
                                  <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: '500' }}>
                                    {index + 1}
                                  </td>
                                  <td style={{ padding: '0.5rem', fontWeight: '600', color: 'var(--primary-color)' }}>
                                    {record.customPatientId}
                                  </td>
                                  <td style={{ padding: '0.5rem', fontWeight: 'bold' }}>
                                    {record.patientName}
                                  </td>
                                  <td style={{ padding: '0.5rem' }}>
                                    {record.motherName || (record.patient && record.patient.motherName) || 'N/A'}
                                  </td>
                                  <td style={{ padding: '0.5rem' }}>
                                    {record.address || 'N/A'}
                                  </td>
                                  <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                                    <button 
                                      type="button" 
                                      onClick={() => handleRemoveStagedRecord(record.id)}
                                      style={{ color: '#ef4444', backgroundColor: '#fee2e2', border: 'none', borderRadius: '0.25rem', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 'bold' }}
                                    >
                                      Remove
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Receiver Information Panel */}
                    {selectedIssueIds.size > 0 && (
                      <form onSubmit={handleBulkIssue} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '0.375rem', marginTop: '0.5rem' }}>
                        <h4 style={{ margin: 0, color: '#b45309', fontSize: '0.9rem', fontWeight: 'bold' }}>
                          Receiver Details (for {selectedIssueIds.size} record(s))
                        </h4>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#78350f' }}>Receiver Name *</label>
                            <input 
                              type="text" 
                              required
                              value={issueForm.receiverName}
                              onChange={e => setIssueForm({ ...issueForm, receiverName: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #fcd34d', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#78350f' }}>Phone Number</label>
                            <input 
                              type="text" 
                              value={issueForm.receiverPhone}
                              onChange={e => setIssueForm({ ...issueForm, receiverPhone: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #fcd34d', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#78350f' }}>Address</label>
                          <input 
                            type="text" 
                            value={issueForm.receiverAddress}
                            onChange={e => setIssueForm({ ...issueForm, receiverAddress: e.target.value })}
                            style={{ padding: '0.4rem', border: '1px solid #fcd34d', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#78350f' }}>Purpose</label>
                            <input 
                              type="text" 
                              value={issueForm.purpose}
                              onChange={e => setIssueForm({ ...issueForm, purpose: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #fcd34d', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#78350f' }}>Remarks</label>
                            <input 
                              type="text" 
                              value={issueForm.remarks}
                              onChange={e => setIssueForm({ ...issueForm, remarks: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #fcd34d', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>

                        <button 
                          type="submit"
                          
                          style={{ marginTop: '0.5rem', padding: '0.5rem', backgroundColor: '#d97706', color: 'white', border: 'none', borderRadius: '0.25rem', fontWeight: 'bold', cursor: 'pointer', opacity: 1 }}
                        >
                          {submittingMovement ? 'Processing...' : '📁 ISSUE RECORDS'}
                        </button>
                      </form>
                    )}
                  </div>

                  {/* RECEIVE SECTION */}
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '1.5rem', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                      <h3 style={{ margin: 0, color: '#16a34a', fontSize: '1.15rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        📥 RECEIVE SECTION
                      </h3>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <label style={{ fontWeight: '500', fontSize: '0.875rem', color: '#475569' }}>Receive Date</label>
                      <input 
                        type="date" 
                        value={receiveForm.receiveDate}
                        onChange={e => setReceiveForm({ ...receiveForm, receiveDate: e.target.value })}
                        style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', outline: 'none', backgroundColor: '#f8fafc' }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <label style={{ fontWeight: '500', fontSize: '0.875rem', color: '#475569' }}>Search Issued Records</label>
                      <input 
                        type="text" 
                        placeholder={selectedRecordType === 'Case Sheet' ? "Search issued to, Patient Name or IP No..." : "Search issued to, Patient Name, IP No or SL.No..."}
                        value={searchReceiveText}
                        onChange={e => setSearchReceiveText(e.target.value)}
                        style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', outline: 'none' }}
                      />
                    </div>

                    {/* Issued entries list */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <label style={{ fontWeight: '600', fontSize: '0.875rem', color: '#1e293b' }}>Select Issued Records to Receive:</label>
                      <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.375rem' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                          <thead style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0, borderBottom: '1px solid #e2e8f0', zIndex: 1 }}>
                            <tr>
                              <th style={{ padding: '0.5rem', width: '35px', textAlign: 'center' }}>
                                <input 
                                  type="checkbox"
                                  checked={filteredIssuedForReceive.length > 0 && selectedReceiveIds.size === filteredIssuedForReceive.length}
                                  onChange={handleSelectAllReceive}
                                  style={{ cursor: 'pointer' }}
                                />
                              </th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>
                                {selectedRecordType === 'Case Sheet' ? 'IP No' : 'IP No / SL.No'}
                              </th>
                              <th style={{ padding: '0.5rem', textAlign: 'left' }}>Issued To</th>
                              <th style={{ padding: '0.5rem', textAlign: 'center' }}>Pending</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredIssuedForReceive.length === 0 ? (
                              <tr><td colSpan="4" style={{ padding: '1rem', textAlign: 'center', color: '#94a3b8' }}>No pending issued records.</td></tr>
                            ) : (
                              filteredIssuedForReceive.map((mv, i) => {
                                const days = calculatePendingDays(mv.issueDate);
                                let alertBg = 'transparent';
                                let alertColor = '#475569';
                                if (days >= 1 && days <= 4) {
                                  alertBg = '#fff7ed';
                                  alertColor = '#c2410c';
                                } else if (days >= 5) {
                                  alertBg = '#fef2f2';
                                  alertColor = '#b91c1c';
                                }
                                return (
                                  <tr key={mv.dischargeEntry?.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: selectedReceiveIds.has(mv.dischargeEntry?.id) ? '#e6f4ea' : alertBg }}>
                                    <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                                      <input 
                                        type="checkbox"
                                        checked={selectedReceiveIds.has(mv.dischargeEntry?.id)}
                                        onChange={() => handleSelectReceive(mv.dischargeEntry?.id)}
                                        style={{ cursor: 'pointer' }}
                                      />
                                    </td>
                                    <td style={{ padding: '0.5rem' }}>
                                      {selectedRecordType === 'Case Sheet' ? (
                                        <div style={{ fontWeight: '600', color: 'var(--primary-color)' }}>{mv.dischargeEntry?.customPatientId}</div>
                                      ) : (
                                        <>
                                          <div style={{ fontWeight: '600', color: 'var(--primary-color)' }}>{mv.dischargeEntry?.dischargeNumber || 'N/A'}</div>
                                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mv.dischargeEntry?.customPatientId}</div>
                                        </>
                                      )}
                                      <div style={{ fontSize: '0.8rem', fontWeight: 'bold', textTransform: 'uppercase', marginTop: '0.15rem' }}>{mv.dischargeEntry?.patientName}</div>
                                    </td>
                                    <td style={{ padding: '0.5rem' }}>
                                      <div style={{ fontWeight: '500' }}>{mv.receiverName}</div>
                                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mv.receiverPhone || 'No Phone'}</div>
                                    </td>
                                    <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                                      <span style={{ padding: '0.15rem 0.4rem', borderRadius: '0.25rem', fontSize: '0.75rem', fontWeight: 'bold', backgroundColor: days >= 5 ? '#fecaca' : (days >= 1 ? '#fed7aa' : '#e2e8f0'), color: alertColor }}>
                                        {days} Days
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Receiver Information Panel */}
                    {selectedReceiveIds.size > 0 && (
                      <form onSubmit={handleBulkReceive} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem', backgroundColor: '#e6f4ea', border: '1px solid #a3cfbb', borderRadius: '0.375rem', marginTop: '0.5rem' }}>
                        <h4 style={{ margin: 0, color: '#146c43', fontSize: '0.9rem', fontWeight: 'bold' }}>
                          Receive Details (for {selectedReceiveIds.size} record(s))
                        </h4>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#0f5132' }}>Received By *</label>
                            <input 
                              type="text" 
                              required
                              value={receiveForm.receivedBy}
                              onChange={e => setReceiveForm({ ...receiveForm, receivedBy: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #a3cfbb', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#0f5132' }}>Phone Number</label>
                            <input 
                              type="text" 
                              value={receiveForm.receivedPhone}
                              onChange={e => setReceiveForm({ ...receiveForm, receivedPhone: e.target.value })}
                              style={{ padding: '0.4rem', border: '1px solid #a3cfbb', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <label style={{ fontSize: '0.75rem', fontWeight: '500', color: '#0f5132' }}>Remarks</label>
                          <input 
                            type="text" 
                            value={receiveForm.remarks}
                            onChange={e => setReceiveForm({ ...receiveForm, remarks: e.target.value })}
                            style={{ padding: '0.4rem', border: '1px solid #a3cfbb', borderRadius: '0.25rem', outline: 'none', fontSize: '0.85rem' }}
                          />
                        </div>

                        <button 
                          type="submit"
                          
                          style={{ marginTop: '0.5rem', padding: '0.5rem', backgroundColor: '#198754', color: 'white', border: 'none', borderRadius: '0.25rem', fontWeight: 'bold', cursor: 'pointer', opacity: 1 }}
                        >
                          {submittingMovement ? 'Processing...' : '📥 RECEIVE RECORDS'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* IMMUTABLE TRANSACTION HISTORY */}
                <div style={{ border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '1.5rem', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 1px 3px 0 rgba(0,0,0,0.05)', marginTop: '0.5rem' }}>
                  <h3 style={{ margin: 0, color: '#475569', fontSize: '1.15rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    📜 IMMUTABLE TRANSACTION HISTORY
                  </h3>


                  
                  <DragScrollContainer>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid var(--border-color)' }}>
                          <th style={{ padding: '0.75rem' }}>Record Type</th>
                          <th style={{ padding: '0.75rem' }}>IP No / SL.No</th>
                          <th style={{ padding: '0.75rem' }}>Patient ID & Name</th>
                          <th style={{ padding: '0.75rem' }}>Mother's Admission IP No</th>
                          <th style={{ padding: '0.75rem' }}>Baby Gender</th>
                          <th style={{ padding: '0.75rem' }}>Date of Birth</th>
                          <th style={{ padding: '0.75rem' }}>Time of Birth</th>
                          <th style={{ padding: '0.75rem' }}>Birth Weight (Kg)</th>
                          <th style={{ padding: '0.75rem' }}>Length (cm)</th>
                          <th style={{ padding: '0.75rem' }}>Head Circumference (cm)</th>
                          <th style={{ padding: '0.75rem' }}>Delivery Type</th>
                          <th style={{ padding: '0.75rem' }}>Place of Birth</th>
                          <th style={{ padding: '0.75rem' }}>Issue Date</th>
                          <th style={{ padding: '0.75rem' }}>Issued To (Phone)</th>
                          <th style={{ padding: '0.75rem' }}>Purpose</th>
                          <th style={{ padding: '0.75rem' }}>Receive Date / Time</th>
                          <th style={{ padding: '0.75rem' }}>Received By (Phone)</th>
                          <th style={{ padding: '0.75rem' }}>Status</th>
                          <th style={{ padding: '0.75rem' }}>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recordMovements.length === 0 ? (
                          <tr><td colSpan="19" style={{ padding: '1.5rem', textAlign: 'center', color: '#94a3b8' }}>No movement history found.</td></tr>
                        ) : (
                          recordMovements.map((mv, i) => (
                            <tr key={mv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td style={{ padding: '0.75rem', fontWeight: '600' }}>{mv.recordType}</td>
                              <td style={{ padding: '0.75rem', fontWeight: 'bold', color: 'var(--primary-color)' }}>
                                {mv.recordType === 'Case Sheet' ? mv.dischargeEntry?.customPatientId : (mv.dischargeEntry?.dischargeNumber || 'N/A')}
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>{mv.dischargeEntry?.patientName}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mv.dischargeEntry?.customPatientId}</div>
                              </td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.motherIpNo || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.isNewborn ? (mv.dischargeEntry?.gender || '—') : '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.dateOfBirth || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.timeOfBirth || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.birthWeight || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.babyLength || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.headCircumference || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.deliveryType || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>{mv.dischargeEntry?.placeOfBirth || '—'}</td>
                              <td style={{ padding: '0.75rem', fontWeight: '500' }}>{mv.issueDate || '—'}</td>
                              <td style={{ padding: '0.75rem' }}>
                                <div>{mv.receiverName}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mv.receiverPhone || '—'}</div>
                              </td>
                              <td style={{ padding: '0.75rem' }}>{mv.purpose || '—'}</td>
                              <td style={{ padding: '0.75rem', fontWeight: '500' }}>
                                {mv.receiveDate ? `${mv.receiveDate} ${mv.receiveTime ? mv.receiveTime.substring(0, 5) : ''}` : '—'}
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                {mv.receivedBy ? (
                                  <>
                                    <div>{mv.receivedBy}</div>
                                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mv.receivedPhone || '—'}</div>
                                  </>
                                ) : '—'}
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                <span style={{ 
                                  padding: '0.2rem 0.5rem', 
                                  borderRadius: '0.25rem', 
                                  fontSize: '0.75rem', 
                                  fontWeight: 'bold',
                                  backgroundColor: mv.status === 'ISSUED' ? '#fff3cd' : '#d1e7dd',
                                  color: mv.status === 'ISSUED' ? '#664d03' : '#0f5132'
                                }}>
                                  {mv.status}
                                </span>
                              </td>
                              <td style={{ padding: '0.75rem', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={`Issue: ${mv.remarks || ''}\nReceive: ${mv.receiveRemarks || ''}`}>
                                {mv.status === 'ISSUED' ? mv.remarks : mv.receiveRemarks || '—'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </DragScrollContainer>
                  {recordMovements.length > 0 && (
                        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
                          <div style={{ display: 'flex', gap: '1rem' }}>
                            <button 
                              onClick={() => setRecordMovementPage(prev => Math.max(prev - 1, 0))} 
                              disabled={recordMovementPage === 0}
                              style={{ padding: '0.5rem 1.25rem', backgroundColor: recordMovementPage === 0 ? '#f1f5f9' : '#e2e8f0', color: recordMovementPage === 0 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: recordMovementPage === 0 ? 'not-allowed' : 'pointer' }}
                            >
                              Previous
                            </button>
                            <button 
                              onClick={() => setRecordMovementPage(prev => Math.min(prev + 1, recordMovementTotalPages - 1))} 
                              disabled={recordMovementPage >= recordMovementTotalPages - 1}
                              style={{ padding: '0.5rem 1.25rem', backgroundColor: recordMovementPage >= recordMovementTotalPages - 1 ? '#f1f5f9' : '#e2e8f0', color: recordMovementPage >= recordMovementTotalPages - 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: recordMovementPage >= recordMovementTotalPages - 1 ? 'not-allowed' : 'pointer' }}
                            >
                              Next
                            </button>
                          </div>
                          <span style={{ color: '#475569', fontWeight: '500' }}>
                            Page {recordMovementPage + 1} of {recordMovementTotalPages || 1}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                            <select 
                              value={rowsPerPage} 
                              onChange={(e) => { 
                                setRowsPerPage(Number(e.target.value)); 
                                setPatientsPage(0); setActivePatientsPage(0); setDischargePage(0); setRecordMovementPage(0); setDestinationPage(0);
                              }}
                              style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                            >
                              <option value={10}>10 (Load Less)</option>
                              <option value={25}>25</option>
                              <option value={50}>50</option>
                              <option value={100}>100</option>
                              <option value={500}>500</option>
                              <option value={10000}>All</option>
                            </select>
                          </div>
                        </div>
                      )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'DESTINATION_RECORDS' && (
            <>
              {destinationRecords.length === 0 ? (
                <p>No destination records found.</p>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                    <button onClick={downloadDestinationAsExcel}  className="btn btn-primary" style={{ backgroundColor: '#107c41', borderColor: '#107c41', display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 1 }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg> Download Excel
                    </button>
                  </div>



                  <DragScrollContainer>
                    <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid var(--border-color)' }}>
                          <th style={{ padding: '1rem' }}>patient_{selectedDestinationTable}_id</th>
                          <th style={{ padding: '1rem' }}>Patient ID</th>
                          <th style={{ padding: '1rem' }}>Status / Remark</th>
                          <th style={{ padding: '1rem' }}>Patient Name</th>
                          <th style={{ padding: '1rem' }}>Relation Name</th>
                          <th style={{ padding: '1rem' }}>Admission Date</th>
                          <th style={{ padding: '1rem' }}>Discharge Date</th>
                          <th style={{ padding: '1rem' }}>Income</th>
                          <th style={{ padding: '1rem' }}>Mother's Admission IP No</th>
                          <th style={{ padding: '1rem' }}>Baby Gender</th>
                          <th style={{ padding: '1rem' }}>Date of Birth</th>
                          <th style={{ padding: '1rem' }}>Time of Birth</th>
                          <th style={{ padding: '1rem' }}>Birth Weight (Kg)</th>
                          <th style={{ padding: '1rem' }}>Length (cm)</th>
                          <th style={{ padding: '1rem' }}>Head Circumference (cm)</th>
                          <th style={{ padding: '1rem' }}>Delivery Type</th>
                          <th style={{ padding: '1rem' }}>Place of Birth</th>
                          <th style={{ padding: '1rem' }}>Village Name</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDestinationRecords.length === 0 ? (
                          <tr><td colSpan="18" style={{ padding: '1rem', textAlign: 'center' }}>No records match the current filters.</td></tr>
                        ) : (
                          filteredDestinationRecords.map((record, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                              <td style={{ padding: '1rem', fontWeight: '500' }}>{record.destinationTableId || 'N/A'}</td>
                              <td style={{ padding: '1rem', fontWeight: '500' }}>{record.customPatientId || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>
                                {record.dischargeNumber && record.dischargeNumber.includes('-Re admitted') ? (
                                  <span style={{ color: '#dc2626', fontWeight: 'bold', border: '1px solid #fee2e2', backgroundColor: '#fee2e2', padding: '2px 8px', borderRadius: '4px', fontSize: '0.8rem' }}>
                                    RE-ADMITTED
                                  </span>
                                ) : (
                                  <span style={{ color: '#16a34a', fontWeight: 'bold', fontSize: '0.8rem' }}>ACTIVE DISCHARGE</span>
                                )}
                              </td>
                              <td style={{ padding: '1rem', fontWeight: '600' }}>{record.patientName || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>{record.motherName || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>{record.admissionDate || 'N/A'}</td>
                              <td style={{ padding: '1rem', color: '#b91c1c', fontWeight: 'bold' }}>{record.dischargeDate || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>{record.income || 'N/A'}</td>
                              <td style={{ padding: '1rem' }}>{record.motherIpNo || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.isNewborn ? (record.gender || '—') : '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.dateOfBirth || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.timeOfBirth || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.birthWeight || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.babyLength || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.headCircumference || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.deliveryType || '—'}</td>
                              <td style={{ padding: '1rem' }}>{record.placeOfBirth || '—'}</td>
                              <td style={{ padding: '1rem', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={record.address}>{record.address || 'N/A'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </DragScrollContainer>
                  {destinationRecords.length > 0 && (
                    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '0.5rem', border: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '1rem' }}>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <button 
                          onClick={() => setDestinationPage(prev => Math.max(prev - 1, 0))} 
                          disabled={destinationPage === 0}
                          style={{ padding: '0.5rem 1.25rem', backgroundColor: destinationPage === 0 ? '#f1f5f9' : '#e2e8f0', color: destinationPage === 0 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: destinationPage === 0 ? 'not-allowed' : 'pointer' }}
                        >
                          Previous
                        </button>
                        <button 
                          onClick={() => setDestinationPage(prev => Math.min(prev + 1, destinationTotalPages - 1))} 
                          disabled={destinationPage >= destinationTotalPages - 1}
                          style={{ padding: '0.5rem 1.25rem', backgroundColor: destinationPage >= destinationTotalPages - 1 ? '#f1f5f9' : '#e2e8f0', color: destinationPage >= destinationTotalPages - 1 ? '#94a3b8' : '#334155', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: 'bold', cursor: destinationPage >= destinationTotalPages - 1 ? 'not-allowed' : 'pointer' }}
                        >
                          Next
                        </button>
                      </div>
                      <span style={{ color: '#475569', fontWeight: '500' }}>
                        Page {destinationPage + 1} of {destinationTotalPages || 1}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'bold' }}>Records per page:</label>
                        <select 
                          value={rowsPerPage} 
                          onChange={(e) => { 
                            setRowsPerPage(Number(e.target.value)); 
                            setPatientsPage(0); setActivePatientsPage(0); setDischargePage(0); setRecordMovementPage(0); setDestinationPage(0);
                          }}
                          style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #cbd5e1', cursor: 'pointer' }}
                        >
                          <option value={10}>10 (Load Less)</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                          <option value={500}>500</option>
                          <option value={10000}>All</option>
                        </select>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {activeTab === 'DIET_LIST' && (
            <DietListSection activePatients={activePatients} isPatientInActiveList={isPatientInActiveList} isTrueActivePatient={isTrueActivePatient} />
          )}

          {activeTab === 'ADMISSION_REPORT' && (
            <AdmissionReport />
          )}

          {activeTab === 'DIET_REPORT' && (
            <DietReport />
          )}

          {activeTab === 'DISCHARGE_REPORT' && (
            <DischargeReport />
          )}

          {activeTab === 'ADMISSION' && viewMode === 'PRINT' && submittedData && (
            <div className={`print-view admission-print-preview-container ${printSinglePage ? 'single-page-only' : ''}`}>
              <div className="print-footer no-print" style={{ width: '100%', maxWidth: '210mm', display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginBottom: '1rem' }}>
                <button className="btn btn-outline" onClick={handleNewAdmission}>Back to Form</button>
                <button className="btn btn-primary" onClick={handlePrint}>Print Record</button>
              </div>
              <style>{`
                @media print {
                  @page {
                    size: A4 portrait !important;
                    margin: 0 !important;
                  }

                  html, body {
                    background-color: #ffffff !important;
                    color: #0f3b8c !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    height: auto !important;
                    min-height: 0 !important;
                    overflow: visible !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }

                  .sidebar, .modal-overlay, .no-print, .hamburger-btn, .sidebar-overlay, .content-header, .print-footer {
                    display: none !important;
                    visibility: hidden !important;
                  }

                  #root,
                  .dashboard-wrapper,
                  .main-content,
                  .form-container,
                  .glass-panel,
                  .admission-form-container-override {
                    display: block !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    height: auto !important;
                    min-height: 0 !important;
                    border: none !important;
                    box-shadow: none !important;
                    backdrop-filter: none !important;
                    background: transparent !important;
                    overflow: visible !important;
                    position: static !important;
                  }

                  .print-view, 
                  .admission-print-preview-container {
                    display: block !important;
                    visibility: visible !important;
                    opacity: 1 !important;
                    background: transparent !important;
                    border: none !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    box-shadow: none !important;
                    width: 100% !important;
                    max-width: none !important;
                    overflow: visible !important;
                  }

                  .admission-print-page,
                  .admission-print-page * {
                    visibility: visible !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  
                  .admission-print-page {
                    display: flex !important;
                    visibility: visible !important;
                    opacity: 1 !important;
                    flex-direction: column !important;
                    justify-content: space-between !important;
                    width: 210mm !important;
                    max-width: 210mm !important;
                    height: 295mm !important;
                    max-height: 295mm !important;
                    margin: 0 auto !important;
                    padding: 5mm 7mm !important;
                    box-sizing: border-box !important;
                    background-color: #ffffff !important;
                    color: #0f3b8c !important;
                    position: relative !important;
                    font-size: 13.5px !important;
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                    page-break-after: avoid !important;
                    break-after: avoid !important;
                    border: 2px solid #0f3b8c !important;
                    border-radius: 8px !important;
                  }
                  
                  .admission-print-page.page-one {
                    padding: 5mm 7mm !important;
                  }
                }
                
                .admission-print-preview-container {
                  background-color: #f1f5f9;
                  padding: 2rem;
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                  gap: 2rem;
                }
                
                .admission-print-page {
                  background-color: white;
                  width: 210mm;
                  height: auto;
                  padding: 15mm;
                  box-sizing: border-box;
                  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
                  border: none !important;
                  display: flex;
                  flex-direction: column;
                  position: relative;
                  font-size: 14px !important;
                }

                .admission-print-page,
                .admission-print-page h2,
                .admission-print-page h3,
                .admission-print-page p,
                .admission-print-page strong,
                .admission-print-page span,
                .admission-print-page th,
                .admission-print-page td,
                .admission-print-page table {
                  color: #0f3b8c;
                  border-color: #0f3b8c;
                }

                .transfer-green, .transfer-green div, .transfer-green span, .transfer-green strong, .transfer-green td {
                  color: #0d5c3a !important;
                  border-color: #0d5c3a !important;
                }
                .transfer-green .transfer-header-pill {
                  color: #ffffff !important;
                }
                .discharge-red, .discharge-red div, .discharge-red span, .discharge-red strong, .discharge-red td {
                  color: #5c0d0d !important;
                  border-color: #5c0d0d !important;
                }
                .discharge-red .discharge-header-pill {
                  color: #ffffff !important;
                }
              `}</style>
              
              {/* PAGE 1: சேர்க்கை அட்டை & மாற்று/வெளியேற்ற விவரங்கள் (Patient Information & Transfer/Discharge Details) */}
              <div className="admission-print-page page-one" style={{
                fontFamily: "'Outfit', 'Inter', 'Noto Sans Tamil', 'Segoe UI', sans-serif",
                color: '#0f3b8c',
                padding: '5mm 7mm',
                height: '295mm',
                maxHeight: '295mm',
                width: '210mm',
                maxWidth: '210mm',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: '2px solid #0f3b8c',
                borderRadius: '8px',
                backgroundColor: '#ffffff',
                margin: '0 auto'
              }}>
                {/* Header Section */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', borderBottom: '2.5px solid #0f3b8c', paddingBottom: '8px' }}>
                  {/* Left: TN Logo */}
                  <img src={tnLogo} alt="TN Logo" style={{ width: '75px', height: '75px', objectFit: 'contain' }} />
                  
                  {/* Center: Title */}
                  <div style={{ textAlign: 'center', flexGrow: 1 }}>
                    <h1 style={{ fontSize: '28px', margin: '0', fontWeight: '800', color: '#0f3b8c', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                      GOVERNMENT HOSPITAL
                    </h1>
                    <h2 style={{ fontSize: '23px', margin: '0', fontWeight: '800', color: '#d92323', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                      VIRUTHACHALAM
                    </h2>
                    <div style={{ 
                      display: 'inline-block', 
                      backgroundColor: '#0f3b8c', 
                      color: '#ffffff', 
                      padding: '4px 22px', 
                      borderRadius: '20px', 
                      fontWeight: 'bold', 
                      fontSize: '15px', 
                      marginTop: '4px',
                      textTransform: 'uppercase'
                    }}>
                      ADMISSION CARD & DIET SHEET
                    </div>
                  </div>
                  
                  {/* Right: IP No Box */}
                  <div style={{ 
                    border: '2px solid #0f3b8c', 
                    borderRadius: '12px', 
                    padding: '8px 12px', 
                    minWidth: '150px', 
                    height: 'fit-content',
                    textAlign: 'left'
                  }}>
                    <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f3b8c' }}>IP No. : </span>
                    <span style={{ fontWeight: '900', fontSize: '18px', color: '#000000', borderBottom: '1.5px solid #000000', paddingLeft: '6px', minWidth: '65px', display: 'inline-block' }}>
                      {submittedData.patientId}
                    </span>
                  </div>
                </div>

                {/* Patient Info Boxes */}
                <div style={{ display: 'flex', gap: '15px', width: '100%', marginTop: '10px' }}>
                  {/* Left Column Box */}
                  <div style={{ 
                    flex: 1, 
                    border: '2px solid #0f3b8c', 
                    borderRadius: '8px', 
                    padding: '10px 12px', 
                    position: 'relative',
                    paddingTop: '20px'
                  }}>
                    {/* Header Pill */}
                    <div style={{
                      position: 'absolute',
                      top: '-12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: '#0f3b8c',
                      color: '#ffffff',
                      padding: '3px 18px',
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      whiteSpace: 'nowrap'
                    }}>
                      LEFT SIDE BOX-1
                    </div>
                    
                    {/* Fields */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Ward & Bed No.</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.wardName} / _________
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Age / Gender</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.age} / {submittedData.gender}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Relation Name</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.motherName || 'N/A'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Admission Date</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.admissionDate}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Mobile No.</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.mobileNo}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '125px' }}>Occupation</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.occupation || 'N/A'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline' }}>
                          <span style={{ fontWeight: 'bold', width: '125px' }}>Address</span>
                          <span style={{ margin: '0 4px' }}>:</span>
                          <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px', wordBreak: 'break-word' }}>
                            {submittedData.address}
                          </span>
                        </div>
                        <div style={{ borderBottom: '1.5px solid #0f3b8c', height: '18px', marginTop: '4px' }}></div>
                        <div style={{ borderBottom: '1.5px solid #0f3b8c', height: '18px', marginTop: '4px' }}></div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column Box */}
                  <div style={{ 
                    flex: 1, 
                    border: '2px solid #0f3b8c', 
                    borderRadius: '8px', 
                    padding: '10px 12px', 
                    position: 'relative',
                    paddingTop: '20px'
                  }}>
                    {/* Header Pill */}
                    <div style={{
                      position: 'absolute',
                      top: '-12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: '#0f3b8c',
                      color: '#ffffff',
                      padding: '3px 18px',
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      whiteSpace: 'nowrap'
                    }}>
                      RIGHT SIDE BOX-1
                    </div>
                    
                    {/* Fields */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>IP No.</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.patientId}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>Patient Name</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px', textTransform: 'uppercase' }}>
                          {submittedData.patientName}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>Case Type</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.caseType === 'MLC' ? 'MLC (AR No: ' + (submittedData.arNo || 'N/A') + ')' : 'NON MLC'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>Admission Time</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {formatTime12Hour(submittedData.admissionTime)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>Aadhaar No.</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.aadharNo || 'N/A'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px' }}>Monthly Income</span>
                        <span style={{ margin: '0 4px' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          {submittedData.income || 'N/A'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline' }}>
                          <span style={{ fontWeight: 'bold', width: '135px' }}>Diagnosis / Remarks</span>
                          <span style={{ margin: '0 4px' }}>:</span>
                          <span style={{ borderBottom: '1.5px solid #0f3b8c', flexGrow: 1, color: '#000000', fontWeight: 'bold', paddingBottom: '1px' }}>
                          </span>
                        </div>
                        <div style={{ borderBottom: '1.5px solid #0f3b8c', height: '18px', marginTop: '4px' }}></div>
                        <div style={{ borderBottom: '1.5px solid #0f3b8c', height: '18px', marginTop: '4px' }}></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Diet Distribution Sheet Section */}
                <div style={{ 
                  border: '2px solid #0f3b8c', 
                  borderRadius: '8px', 
                  padding: '10px 12px', 
                  position: 'relative',
                  paddingTop: '20px',
                  marginTop: '10px',
                  width: '100%',
                  boxSizing: 'border-box'
                }}>
                  {/* Header Pill */}
                  <div style={{
                    position: 'absolute',
                    top: '-12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: '#0f3b8c',
                    color: '#ffffff',
                    padding: '3px 24px',
                    borderRadius: '12px',
                    fontWeight: 'bold',
                    fontSize: '13px',
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase'
                  }}>
                    Diet Distribution Sheet
                  </div>
                  
                  {/* Diet Table */}
                  <table style={{ 
                    width: '100%', 
                    borderCollapse: 'collapse', 
                    border: 'none',
                    fontSize: '13px',
                    textAlign: 'center'
                  }}>
                    <thead>
                      <tr>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', borderLeft: 'none', padding: '6px', width: '12%', color: '#0f3b8c', fontWeight: 'bold' }}>Date</th>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', padding: '6px', width: '16%', color: '#0f3b8c', fontWeight: 'bold' }}>Morning</th>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', padding: '6px', width: '16%', color: '#0f3b8c', fontWeight: 'bold' }}>Noon</th>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', padding: '6px', width: '16%', color: '#0f3b8c', fontWeight: 'bold' }}>Evening</th>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', padding: '6px', width: '16%', color: '#0f3b8c', fontWeight: 'bold' }}>Night</th>
                        <th style={{ border: '1.5px solid #0f3b8c', borderTop: 'none', borderRight: 'none', padding: '6px', width: '24%', color: '#0f3b8c', fontWeight: 'bold' }}>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...Array(6)].map((_, i) => (
                        <tr key={i}>
                          <td style={{ border: '1.5px solid #0f3b8c', borderLeft: 'none', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                          <td style={{ border: '1.5px solid #0f3b8c', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                          <td style={{ border: '1.5px solid #0f3b8c', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                          <td style={{ border: '1.5px solid #0f3b8c', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                          <td style={{ border: '1.5px solid #0f3b8c', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                          <td style={{ border: '1.5px solid #0f3b8c', borderRight: 'none', height: '26px', borderBottom: i === 5 ? 'none' : '1.5px solid #0f3b8c' }}></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Transfer & Discharge Details */}
                <div style={{ display: 'flex', gap: '15px', width: '100%', marginTop: '10px' }}>
                  {/* Left Column: Transfer Details */}
                  <div className="transfer-green" style={{ 
                    flex: 1, 
                    border: '2px solid #0d5c3a', 
                    borderRadius: '8px', 
                    padding: '10px 12px', 
                    position: 'relative',
                    paddingTop: '20px',
                    color: '#0d5c3a'
                  }}>
                    {/* Header Pill */}
                    <div className="transfer-header-pill" style={{
                      position: 'absolute',
                      top: '-12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: '#0d5c3a',
                      color: '#ffffff',
                      padding: '3px 20px',
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      whiteSpace: 'nowrap',
                      textTransform: 'uppercase'
                    }}>
                      Transfer Details
                    </div>
                    
                    {/* Fields */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px', color: '#0d5c3a' }}>Transfer To Ward</span>
                        <span style={{ margin: '0 4px', color: '#0d5c3a' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0d5c3a', flexGrow: 1 }}></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '135px', color: '#0d5c3a' }}>Transfer Out Date</span>
                        <span style={{ margin: '0 4px', color: '#0d5c3a' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0d5c3a', flexGrow: 1 }}></span>
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                        <span style={{ fontWeight: 'bold', color: '#0d5c3a' }}>Medical Officer Signature :</span>
                        <div style={{ 
                          border: '1.5px solid #0d5c3a', 
                          borderRadius: '6px', 
                          height: '48px', 
                          width: '100%',
                          backgroundColor: '#ffffff'
                        }}></div>
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'baseline', marginTop: '2px' }}>
                        <span style={{ fontWeight: 'bold', width: '135px', color: '#0d5c3a' }}>Medical Officer Name</span>
                        <span style={{ margin: '0 4px', color: '#0d5c3a' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #0d5c3a', flexGrow: 1 }}></span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Discharge Details */}
                  <div className="discharge-red" style={{ 
                    flex: 1, 
                    border: '2px solid #5c0d0d', 
                    borderRadius: '8px', 
                    padding: '10px 12px', 
                    position: 'relative',
                    paddingTop: '20px',
                    color: '#5c0d0d'
                  }}>
                    {/* Header Pill */}
                    <div className="discharge-header-pill" style={{
                      position: 'absolute',
                      top: '-12px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: '#5c0d0d',
                      color: '#ffffff',
                      padding: '3px 20px',
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      whiteSpace: 'nowrap',
                      textTransform: 'uppercase'
                    }}>
                      Discharge Details
                    </div>
                    
                    {/* Fields */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', fontSize: '13.5px' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '110px', color: '#5c0d0d' }}>Discharge Date</span>
                        <span style={{ margin: '0 4px', color: '#5c0d0d' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #5c0d0d', flexGrow: 1 }}></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '110px', color: '#5c0d0d' }}>Discharge Time</span>
                        <span style={{ margin: '0 4px', color: '#5c0d0d' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #5c0d0d', flexGrow: 1 }}></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '110px', color: '#5c0d0d' }}>Discharge Type</span>
                        <span style={{ margin: '0 4px', color: '#5c0d0d' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #5c0d0d', flexGrow: 1 }}></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '110px', color: '#5c0d0d' }}>Case Type</span>
                        <span style={{ margin: '0 4px', color: '#5c0d0d' }}>:</span>
                        <span style={{ borderBottom: '1.5px solid #5c0d0d', flexGrow: 1 }}></span>
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{ fontWeight: 'bold', color: '#5c0d0d' }}>Sign & Seal :</span>
                        <div style={{ 
                          border: '1.5px solid #5c0d0d', 
                          borderRadius: '6px', 
                          height: '42px', 
                          width: '100%',
                          backgroundColor: '#ffffff'
                        }}></div>
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'baseline' }}>
                        <span style={{ fontWeight: 'bold', width: '45px', color: '#5c0d0d' }}>Name:</span>
                        <span style={{ borderBottom: '1.5px solid #5c0d0d', flexGrow: 1 }}></span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Note */}
                <div style={{ 
                  textAlign: 'center', 
                  fontSize: '14px', 
                  fontWeight: 'bold', 
                  color: '#0f3b8c',
                  marginTop: '12px',
                  width: '100%'
                }}>
                  Note : All entries should be filled manually only.
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ADMISSION' && viewMode === 'FORM' && (
            <div className="admission-form-wrapper" style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
                      
                      {/* NEW ACTIVE PATIENTS REPORT UI */}
                      <style>{`
                        .new-adm-stats-boxes {
                          display: flex;
                          gap: 8px;
                          margin-bottom: 20px;
                          padding: 10px;
                          background: white;
                          border-radius: 6px;
                          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                          border: 1px solid #e2e8f0;
                          justify-content: space-around;
                        }
                        .stat-box {
                          display: flex;
                          align-items: center;
                          gap: 8px;
                          padding: 10px;
                          border-left: 4px solid transparent;
                          background: #f8fafc;
                          border-radius: 4px;
                          cursor: pointer;
                          user-select: none;
                          transition: transform 0.2s ease, box-shadow 0.2s ease;
                        }
                        .stat-box:hover {
                          transform: translateY(-2px);
                          box-shadow: 0 4px 10px rgba(0,0,0,0.12);
                        }
                        .stat-box.green { border-left-color: #16a34a; }
                        .stat-box.red { border-left-color: #dc2626; }
                        .stat-box.purple { border-left-color: #9333ea; }
                        .stat-box.blue { border-left-color: #2563eb; }
                        .stat-box.orange { border-left-color: #ea580c; }
                        
                        .stat-icon { font-size: 24px; }
                        .stat-text {
                          display: flex;
                          flex-direction: column;
                          align-items: center;
                        }
                        .stat-label { font-size: 14px; font-weight: bold; color: #94a3b8; }
                        .stat-value { font-size: 24px; font-weight: 900; line-height: 1; }
                        
                        .stat-box.green .stat-icon, .stat-box.green .stat-label { color: #4ade80; }
                        .stat-box.green .stat-value { color: #22c55e; }
                        
                        .stat-box.red .stat-icon, .stat-box.red .stat-label { color: #f87171; }
                        .stat-box.red .stat-value { color: #ef4444; }
                        
                        .stat-box.purple .stat-icon, .stat-box.purple .stat-label { color: #c084fc; }
                        .stat-box.purple .stat-value { color: #a855f7; }
                        
                        .stat-box.blue .stat-icon, .stat-box.blue .stat-label { color: #60a5fa; }
                        .stat-box.blue .stat-value { color: #3b82f6; }
                        
                        .stat-box.orange .stat-icon, .stat-box.orange .stat-label { color: #fb923c; }
                        .stat-box.orange .stat-value { color: #f97316; }
                      `}</style>
                      <div className="new-adm-stats-boxes">
                        <div className="stat-box green" onClick={() => openStatsModal("TODAY_ADMISSIONS", "Today's Admissions")} title="Click to view Today's Admission Report">
                          <div className="stat-icon">🟢</div>
                          <div className="stat-text">
                            <div className="stat-label">TODAY'S ADMISSIONS</div>
                            <div className="stat-value">
                              {dashboardStats.todaysAdmissions}
                            </div>
                          </div>
                        </div>
                        <div className="stat-box red" onClick={() => openStatsModal("TODAY_DISCHARGES", "Today's Discharges")} title="Click to view Today's Discharge Report">
                          <div className="stat-icon">🔴</div>
                          <div className="stat-text">
                            <div className="stat-label">TODAY'S DISCHARGES</div>
                            <div className="stat-value">
                              {dashboardStats.todaysDischarges}
                            </div>
                          </div>
                        </div>
                        <div className="stat-box purple" onClick={() => openStatsModal("OCCUPIED_BEDS", "Occupied Beds / Active Patients")} title="Click to view Occupied Beds / Active Patients List">
                          <div className="stat-icon">🟣</div>
                          <div className="stat-text">
                            <div className="stat-label">NO. OF OCCUPIED BEDS</div>
                            <div className="stat-value">{totalVerifiedActiveCount}</div>
                          </div>
                        </div>
                        <div className="stat-box blue" onClick={() => setActiveTab('DIET_REPORT')} title="Click to view Bed Occupancy Report">
                          <div className="stat-icon">🔵</div>
                          <div className="stat-text">
                            <div className="stat-label">BED OCCUPANCY (%)</div>
                            <div className="stat-value">
                              {((totalVerifiedActiveCount / 368) * 100).toFixed(2)} %
                            </div>
                          </div>
                        </div>
                        <div className="stat-box orange" onClick={() => setActiveTab('DIET_REPORT')} title="Click to view Sanctioned Beds Report">
                          <div className="stat-icon">🛏️</div>
                          <div className="stat-text">
                            <div className="stat-label">Sanctioned Beds</div>
                            <div className="stat-value">368</div>
                          </div>
                        </div>
                      </div>
                      
                      {/* LIVE SHIFT COUNTS */}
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

                      {/* WARD LIVE REPORTS BREAKDOWN */}
                      <div style={{ marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                        {/* 1. BED OCCUPIED , AVAILABLE PATIENT IN WARD */}
                        <div style={{
                          background: '#ffffff',
                          borderRadius: '8px',
                          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)',
                          border: '2px solid #0284c7',
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            background: '#0284c7',
                            color: '#ffffff',
                            padding: '7px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            fontWeight: '800',
                            fontSize: '15px',
                            letterSpacing: '0.5px'
                          }}>
                            <Users size={19} color="#ffffff" />
                            <span>BED OCCUPIED , AVAILABLE PATIENT IN WARD</span>
                          </div>
                          <div style={{ overflowX: 'auto', width: '100%' }}>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(12, minmax(68px, 1fr))',
                              minWidth: '816px'
                            }}>
                              {LIVE_REPORT_WARDS.map((w, idx) => (
                                <div
                                  key={w.id}
                                  onClick={() => openStatsModal('OCCUPIED_BEDS', `Occupied Beds / Active Patients - ${w.fullName}`, w.id)}
                                  title={`Click to view ${w.fullName} active patients`}
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    borderRight: idx < 11 ? '1px solid #cbd5e1' : 'none',
                                    cursor: 'pointer',
                                    userSelect: 'none',
                                    transition: 'filter 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.filter = 'brightness(0.95)'}
                                  onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}
                                >
                                  <div style={{
                                    background: w.color,
                                    color: '#ffffff',
                                    padding: '6px 2px',
                                    fontWeight: '800',
                                    fontSize: '13px',
                                    textAlign: 'center',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                  }}>
                                    {w.label}
                                  </div>
                                  <div style={{
                                    background: '#ffffff',
                                    color: '#0f172a',
                                    padding: '8px 2px',
                                    fontWeight: '900',
                                    fontSize: '20px',
                                    textAlign: 'center'
                                  }}>
                                    {wardOccupiedLiveCounts[w.id] || 0}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* 2. Discharge Live Report */}
                        <div style={{
                          background: '#ffffff',
                          borderRadius: '8px',
                          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)',
                          border: '2px solid #0284c7',
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            background: '#0284c7',
                            color: '#ffffff',
                            padding: '7px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            fontWeight: '800',
                            fontSize: '16px',
                            letterSpacing: '0.5px'
                          }}>
                            <BedDouble size={19} color="#ffffff" />
                            <span>Discharge Live Report</span>
                          </div>
                          <div style={{ overflowX: 'auto', width: '100%' }}>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(12, minmax(68px, 1fr))',
                              minWidth: '816px'
                            }}>
                              {LIVE_REPORT_WARDS.map((w, idx) => (
                                <div
                                  key={w.id}
                                  onClick={() => openStatsModal('TODAY_DISCHARGES', `Today's Discharges - ${w.fullName}`, w.id)}
                                  title={`Click to view ${w.fullName} today discharges`}
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    borderRight: idx < 11 ? '1px solid #cbd5e1' : 'none',
                                    cursor: 'pointer',
                                    userSelect: 'none',
                                    transition: 'filter 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.filter = 'brightness(0.95)'}
                                  onMouseLeave={(e) => e.currentTarget.style.filter = 'none'}
                                >
                                  <div style={{
                                    background: w.color,
                                    color: '#ffffff',
                                    padding: '6px 2px',
                                    fontWeight: '800',
                                    fontSize: '13px',
                                    textAlign: 'center',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                  }}>
                                    {w.label}
                                  </div>
                                  <div style={{
                                    background: '#ffffff',
                                    color: '#0f172a',
                                    padding: '8px 2px',
                                    fontWeight: '900',
                                    fontSize: '20px',
                                    textAlign: 'center'
                                  }}>
                                    {wardDischargeLiveCounts[w.id] || 0}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

              <style>{`
                .new-adm-wrapper {
                  background: white;
                  border: 2px solid #0f172a;
                  border-radius: 4px;
                  overflow: visible;
                  font-family: 'Inter', sans-serif;
                  color: #1e293b;
                  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
                  flex-grow: 1;
                  display: flex;
                  flex-direction: column;
                  position: relative;
                  margin-top: 15px;
                }

                .new-adm-header {
                  background: #0f172a;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  padding: 4px 15px;
                  border-bottom: 2px solid #fbbf24;
                  color: white;
                }
                .new-adm-header-center {
                  text-align: center;
                  flex-grow: 1;
                }
                .new-adm-header-center h2 {
                  font-size: 30px;
                  font-weight: 800;
                  margin: 0;
                  letter-spacing: 0.5px;
                  color: white;
                }
                .new-adm-header-center h3 {
                  font-size: 24px;
                  font-weight: 700;
                  margin: 0;
                  color: #fbbf24;
                }
                .new-adm-print-btn {
                  background: #fbbf24;
                  color: #000;
                  font-weight: 800;
                  border: none;
                  padding: 6px 16px;
                  border-radius: 4px;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  gap: 8px;
                  font-size: 15px;
                }
                .new-adm-stats-bar {
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  padding: 4px 10px;
                  background: #0F172A;
                  border-bottom: 1px solid #1e293b;
                }
                .new-adm-stats-boxes {
                  display: flex;
                  gap: 8px;
                  flex-grow: 1;
                  justify-content: space-around;
                }
                .stat-box {
                  display: flex;
                  align-items: center;
                  gap: 8px;
                  padding: 2px 10px;
                  border-left: 1px solid #1e293b;
                }
                .stat-box:first-child { border-left: none; }
                .stat-icon { font-size: 24px; }
                .stat-text {
                  display: flex;
                  flex-direction: column;
                  align-items: center;
                }
                .stat-label { font-size: 14px; font-weight: bold; color: #94a3b8; }
                .stat-value { font-size: 24px; font-weight: 900; line-height: 1; }
                
                .stat-box.green .stat-icon, .stat-box.green .stat-label { color: #4ade80; }
                .stat-box.green .stat-value { color: #22c55e; }
                
                .stat-box.red .stat-icon, .stat-box.red .stat-label { color: #f87171; }
                .stat-box.red .stat-value { color: #ef4444; }
                
                .stat-box.purple .stat-icon, .stat-box.purple .stat-label { color: #c084fc; }
                .stat-box.purple .stat-value { color: #a855f7; }
                
                .stat-box.blue .stat-icon, .stat-box.blue .stat-label { color: #60a5fa; }
                .stat-box.blue .stat-value { color: #3b82f6; }
                
                .stat-box.orange .stat-icon, .stat-box.orange .stat-label { color: #fb923c; }
                .stat-box.orange .stat-value { color: #f97316; }

                
                .child-adm-box input[type="checkbox"] {
                  width: 22px !important;
                  height: 22px !important;
                }
                .new-form-input[type="checkbox"] {
                  width: 22px !important;
                  height: 22px !important;
                }
                select.new-form-input {
                  appearance: auto;
                  background-size: 16px;
                }
                .ticker-wrapper {
                  width: 100%;
                  background: #0F172A;
                  height: 50px;
                  display: flex;
                  align-items: center;
                  overflow: hidden;
                  white-space: nowrap;
                  font-size: 24px;
                  font-weight: bold;
                }
                .ticker-content {
                  display: inline-block;
                  padding-left: 100%;
                  animation: ticker 25s linear infinite;
                }
                .ticker-wrapper:hover .ticker-content {
                  animation-play-state: paused;
                }
                @keyframes ticker {
                  0% { transform: translate3d(0, 0, 0); }
                  100% { transform: translate3d(-100%, 0, 0); }
                }                .new-adm-body {
                  display: grid;
                  grid-template-columns: 1fr 1fr 1fr;
                  flex-grow: 1;
                  background: white;
                }
                .new-col {
                  display: flex;
                  flex-direction: column;
                  border-right: 1px solid #cbd5e1;
                }
                .new-col:last-child { border-right: none; }
                .new-col-header {
                  color: white;
                  font-size: 13px;
                  font-weight: 800;
                  padding: 8px 12px;
                  text-transform: uppercase;
                }
                .new-col-header.green { background: #166534; border-bottom: 2px solid #14532d; }
                .new-col-header.blue { background: #1e40af; border-bottom: 2px solid #1e3a8a; }
                .new-col-header.purple { background: #6b21a8; border-bottom: 2px solid #581c87; }
                
                .col-content {
                  padding: 15px;
                  display: flex;
                  flex-direction: column;
                  gap: 12px;
                }
                .new-form-group {
                  display: flex;
                  flex-direction: column;
                  gap: 4px;
                  margin-bottom: 8px;
                }
                .new-form-label {
                  font-size: 12px;
                  font-weight: 800;
                  color: #dc2626;
                  text-transform: uppercase;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                }
                .new-form-label .edit-btn {
                  color: #16a34a;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  gap: 4px;
                  font-size: 11px;
                }
                .new-form-input {
                  border: 1px solid #cbd5e1;
                  border-radius: 4px;
                  padding: 8px;
                  font-size: 14px;
                  width: 100%;
                  background: white;
                  color: #0f172a;
                  outline: none;
                }
                .new-form-input:disabled {
                  background: #f1f5f9;
                  color: #64748b;
                }
                .new-form-footer {
                  display: flex;
                  justify-content: center;
                  gap: 20px;
                  padding: 15px;
                  background: #f8fafc;
                  border-top: 1px solid #cbd5e1;
                }
                .new-btn-cancel {
                  background: #dc2626;
                  color: white;
                  padding: 10px 40px;
                  border-radius: 6px;
                  font-weight: bold;
                  border: none;
                  cursor: pointer;
                  font-size: 15px;
                }
                .new-btn-save {
                  background: #16a34a;
                  color: white;
                  padding: 10px 40px;
                  border-radius: 6px;
                  font-weight: bold;
                  border: none;
                  cursor: pointer;
                  font-size: 15px;
                  display: flex;
                  align-items: center;
                  gap: 8px;
                }
                .child-adm-box {
                  background: #bae6fd;
                  padding: 4px 8px;
                  border-radius: 4px;
                  font-size: 11px;
                  font-weight: bold;
                  color: #0369a1;
                  display: flex;
                  align-items: center;
                  gap: 6px;
                  cursor: pointer;
                }
              `}</style>
              
              <div className="new-adm-wrapper">

                {/* Header */}
                <div className="new-adm-header">
                  <div ref={missingIpDropdownRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    {/* Yellow Dropdown Button for Missing IP Number */}
                    <button
                      type="button"
                      onClick={handleToggleMissingIpDropdown}
                      className="no-print"
                      style={{
                        backgroundColor: '#ffff00',
                        color: '#d00000',
                        border: '2.5px solid #eab308',
                        borderRadius: '8px',
                        padding: '7px 16px',
                        fontWeight: '900',
                        fontSize: '15px',
                        fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                        letterSpacing: '0.4px',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(234, 179, 8, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.2s ease-in-out'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#fef08a';
                        e.currentTarget.style.transform = 'scale(1.03)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#ffff00';
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                      title="Click to view Missing IP Numbers dropdown"
                    >
                      <span style={{ fontSize: '16px' }}>⚠️</span> Missing IP Number
                      <span style={{ fontSize: '11px', marginLeft: '3px' }}>{isMissingIpDropdownOpen ? '▲' : '▼'}</span>
                      {missingIpData && missingIpData.totalMissingIpNumbers > 0 && (
                        <span style={{ backgroundColor: '#dc2626', color: '#ffffff', borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: '800', marginLeft: '4px' }}>
                          {missingIpData.totalMissingIpNumbers}
                        </span>
                      )}
                    </button>

                    {/* Missing IP Numbers Dropdown Menu */}
                    {isMissingIpDropdownOpen && (
                      <div
                        className="no-print"
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          marginTop: '8px',
                          width: '360px',
                          backgroundColor: '#ffffff',
                          borderRadius: '10px',
                          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                          border: '2px solid #eab308',
                          zIndex: 250,
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          textAlign: 'left'
                        }}
                      >
                        {/* Dropdown Header */}
                        <div style={{ backgroundColor: '#fef9c3', padding: '10px 14px', borderBottom: '1px solid #fde047', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: '800', color: '#854d0e', display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <span>⚠️</span> விடுபட்ட IP எண்கள்
                            </div>
                            <div style={{ fontSize: '11px', color: '#a16207', marginTop: '2px' }}>
                              Series: 17036 – {missingIpData?.currentHighestIpNo || '...'}
                            </div>
                          </div>
                          <span style={{ backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '800' }}>
                            {loadingMissingIp ? '...' : `${missingIpData?.totalMissingIpNumbers ?? 0} Missing`}
                          </span>
                        </div>

                        {/* Search Filter in Dropdown */}
                        <div style={{ padding: '8px 12px', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
                          <input
                            type="text"
                            placeholder="Filter IP number..."
                            value={missingIpFilterQuery}
                            onChange={(e) => setMissingIpFilterQuery(e.target.value)}
                            style={{ width: '100%', padding: '5px 8px', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                          />
                        </div>

                        {/* Dropdown List Items */}
                        <div style={{ maxHeight: '240px', overflowY: 'auto', padding: '4px 0' }}>
                          {loadingMissingIp ? (
                            <div style={{ padding: '14px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                              Loading missing IP numbers...
                            </div>
                          ) : missingIpError ? (
                            <div style={{ padding: '14px', textAlign: 'center', color: '#ef4444', fontSize: '12px' }}>
                              {missingIpError}
                            </div>
                          ) : (() => {
                            const list = missingIpData?.missingList || [];
                            const filtered = missingIpFilterQuery.trim()
                              ? list.filter(item => String(item.missingIpNumber).includes(missingIpFilterQuery.trim()) || String(item.formattedIpNumber).includes(missingIpFilterQuery.trim()))
                              : list;

                            if (list.length === 0) {
                              return (
                                <div style={{ padding: '16px', textAlign: 'center', color: '#15803d', fontSize: '12px' }}>
                                  ✅ எந்த IP எண்ணும் விடுபடவில்லை! (No missing numbers)
                                </div>
                              );
                            }

                            if (filtered.length === 0) {
                              return (
                                <div style={{ padding: '14px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                                  No matches found for "{missingIpFilterQuery}"
                                </div>
                              );
                            }

                            return filtered.map((item) => (
                              <div
                                key={item.missingIpNumber}
                                style={{
                                  padding: '7px 14px',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  borderBottom: '1px solid #f8fafc',
                                  fontSize: '13px',
                                  cursor: 'default',
                                  transition: 'background-color 0.15s'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fffbeb'}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ color: '#94a3b8', fontSize: '11px', width: '22px' }}>#{item.slNo}</span>
                                  <strong style={{ color: '#dc2626', fontFamily: 'monospace', fontSize: '14px' }}>
                                    {item.missingIpNumber}
                                  </strong>
                                  <span style={{ color: '#64748b', fontSize: '12px' }}>({item.formattedIpNumber})</span>
                                </div>
                                <span style={{ fontSize: '10px', fontWeight: '800', color: '#b91c1c', backgroundColor: '#fef2f2', padding: '2px 6px', borderRadius: '4px' }}>
                                  MISSING
                                </span>
                              </div>
                            ));
                          })()}
                        </div>

                        {/* Dropdown Footer with View Full Report */}
                        <div style={{ padding: '8px 12px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={handleOpenMissingIpModal}
                            style={{
                              backgroundColor: '#b45309',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '5px 12px',
                              fontSize: '12px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            📋 Full Report (முழு அறிக்கை)
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsMissingIpDropdownOpen(false)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#64748b',
                              fontSize: '12px',
                              cursor: 'pointer',
                              fontWeight: '600'
                            }}
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="new-adm-header-center" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <img src={tnLogo} alt="TN Logo" style={{ height: '55px', width: '55px', borderRadius: '50%', objectFit: 'contain', backgroundColor: 'white', border: '2px solid white', marginBottom: '5px' }} />
                    <h2>DIET SHEET - ADMISSION FORM</h2>
                    <h3>GOVERNMENT HOSPITAL VRIDHACHALAM</h3>
                  </div>
                  <button type="button" className="new-adm-print-btn" onClick={() => setShowPrintPrompt(true)}>
                    🖨 Old Admission Record
                  </button>
                </div>

                {/* Stats Bar */}
                <div className="new-adm-stats-bar">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', fontWeight: 'bold', color: '#1e40af', cursor: 'pointer', paddingRight: '10px', borderRight: '1px solid #e2e8f0' }}>
                    <input
                      type="checkbox"
                      checked={enableAllFields}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setEnableAllFields(val);
                        setSequentialLock(!val);
                      }}
                      style={{ width: '12px', height: '12px', cursor: 'pointer' }}
                    />
                    Enable All Edit Modes
                  </label>
                  

                </div>

                <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                  {/* Body */}
                  <div className="new-adm-body">
                    {/* Column 1 */}
                    <div className="new-col">
                      <div className="new-col-header green">PERSONAL DETAILS</div>
                      
                      <div className="col-content">
                        {(() => {
                          const currentId = manualPatientId ? (formData.patientId || predictedNextId) : predictedNextId;
                          const hasHyphen = currentId && String(currentId).includes('-');
                          const prefixPart = hasHyphen ? String(currentId).split('-')[0] + '-' : '';
                          const serialPart = hasHyphen ? String(currentId).split('-')[1] : (currentId || '');
                          return (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="new-form-group">
                                <label className="new-form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span>IP NO (AUTO-GENERATED)</span>
                                  <label className="edit-btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 'bold', color: '#0284c7' }}>
                                    <input 
                                      type="checkbox" 
                                      checked={manualPatientId && (isOldIpUnlocked || patientIdEditAllowed)} 
                                      onChange={handleIpEditToggle}
                                      style={{ margin: 0, cursor: 'pointer' }}
                                    /> EDIT
                                  </label>
                                </label>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                  <div style={{ display: 'flex', border: (manualPatientId && (isOldIpUnlocked || patientIdEditAllowed)) ? '1.5px solid #0284c7' : '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden', flexGrow: 1, height: '36px' }}>
                                    {hasHyphen && (
                                      <div style={{ padding: '0 8px', background: '#f1f5f9', fontWeight: 'bold', color: '#64748b', borderRight: '1px solid #cbd5e1', width: '30%', display: 'flex', alignItems: 'center', fontSize: '13px' }}>
                                        {prefixPart}
                                      </div>
                                    )}
                                    <input
                                      type="text"
                                      className="new-form-input"
                                      value={(manualPatientId && (isOldIpUnlocked || patientIdEditAllowed)) ? (formData.patientId !== undefined ? (hasHyphen && String(formData.patientId).includes('-') ? String(formData.patientId).split('-')[1] : formData.patientId) : serialPart) : (hasHyphen ? serialPart : (currentId || ''))}
                                      onChange={(e) => {
                                        if (manualPatientId && (isOldIpUnlocked || patientIdEditAllowed)) {
                                          const val = e.target.value.replace(/\D/g, '');
                                          const fullVal = hasHyphen ? `${prefixPart}${val}` : val;
                                          setFormData(prev => ({ ...prev, patientId: fullVal }));
                                        }
                                      }}
                                      onClick={() => {
                                        if (!manualPatientId || (!isOldIpUnlocked && !patientIdEditAllowed)) {
                                          handleIpEditLockClick();
                                        }
                                      }}
                                      readOnly={!manualPatientId || (!isOldIpUnlocked && !patientIdEditAllowed)}
                                      style={{
                                        border: 'none',
                                        borderRadius: 0,
                                        width: hasHyphen ? '70%' : '100%',
                                        padding: '4px 8px',
                                        backgroundColor: (manualPatientId && (isOldIpUnlocked || patientIdEditAllowed)) ? '#ffffff' : '#f8fafc',
                                        cursor: (!manualPatientId || (!isOldIpUnlocked && !patientIdEditAllowed)) ? 'pointer' : 'text',
                                        fontSize: '14px',
                                        fontWeight: '600',
                                        color: '#0f172a'
                                      }}
                                      placeholder={manualPatientId ? "Enter IP" : (hasHyphen ? serialPart : (currentId || ''))}
                                      title={(!isOldIpUnlocked && !patientIdEditAllowed) ? "Higher Official Authorization required to edit" : "Enter IP Number"}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleToggleIpLock}
                                    style={{
                                      borderRadius: '50%',
                                      border: (isOldIpUnlocked || patientIdEditAllowed) && manualPatientId ? '2.5px solid #10b981' : '2.5px solid #ef4444',
                                      backgroundColor: (isOldIpUnlocked || patientIdEditAllowed) && manualPatientId ? '#ecfdf5' : '#fef2f2',
                                      width: '36px',
                                      height: '36px',
                                      minWidth: '36px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      fontSize: '18px',
                                      padding: 0,
                                      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                                      flexShrink: 0,
                                      transition: 'all 0.2s ease-in-out'
                                    }}
                                    title={(isOldIpUnlocked || patientIdEditAllowed) && manualPatientId ? "Higher Official Authorized (Click to lock)" : "Need Higher Official (Click to authorize)"}
                                  >
                                    {(isOldIpUnlocked || patientIdEditAllowed) && manualPatientId ? '🔓' : '🔒'}
                                  </button>
                                </div>
                                {(!isOldIpUnlocked || !manualPatientId) ? (
                                  <div style={{ color: '#dc2626', fontSize: '11px', marginTop: '3px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span>🔒 Need Higher Official Authorization</span>
                                  </div>
                                ) : (
                                  <div style={{ color: '#059669', fontSize: '11px', marginTop: '3px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span>🔓 Higher Official Authorized</span>
                                  </div>
                                )}

                                {/* Blocked Range Warning (1-17035) */}
                                {(() => {
                                  if (manualPatientId && formData.patientId) {
                                    let num = -1;
                                    const clean = String(formData.patientId).trim();
                                    if (clean.includes('-')) {
                                      num = parseInt(clean.split('-')[1].replace(/\D/g, ''), 10);
                                    } else {
                                      num = parseInt(clean.replace(/\D/g, ''), 10);
                                    }
                                    if (!isNaN(num) && num > 0 && num < 17036) {
                                      return (
                                        <div style={{ color: '#dc2626', fontSize: '11px', marginTop: '3px', fontWeight: '700', lineHeight: '1.3' }}>
                                          ⚠️ Invalid IP: 1–17035 permanently blocked. Series begins from 17036.
                                        </div>
                                      );
                                    }
                                  }
                                  return null;
                                })()}
                              </div>

                              <div className="new-form-group">
                                <label className="new-form-label" style={{ color: '#0284c7', fontWeight: '700', fontSize: '13px' }}>
                                  OLD IP NO / NAME (RE-ADMIT)
                                </label>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                  <input
                                    type="text"
                                    className="new-form-input"
                                    placeholder="Example: 2026-26666"
                                    value={oldIpInput}
                                    onChange={handleOldIpInputChange}
                                    onClick={handleOldIpInputClick}
                                    readOnly={!isOldIpUnlocked}
                                    style={{
                                      flexGrow: 1,
                                      cursor: !isOldIpUnlocked ? 'pointer' : 'text',
                                      backgroundColor: !isOldIpUnlocked ? '#f8fafc' : '#ffffff',
                                      border: oldIpValidationError ? '1.5px solid #ef4444' : '1.5px solid #38bdf8',
                                      borderRadius: '6px',
                                      padding: '6px 10px',
                                      fontSize: '14px'
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        if (isOldIpUnlocked) {
                                          handleOldIpSearch();
                                        } else {
                                          handleOldIpInputClick();
                                        }
                                      }
                                    }}
                                    title={!isOldIpUnlocked ? "Higher Official Authorization required" : "Enter IP Number (e.g. 2026-26666)"}
                                  />
                                  <button
                                    type="button"
                                    onClick={isOldIpUnlocked ? handleOldIpSearch : handleOldIpInputClick}
                                    style={{
                                      background: '#0284c7',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '0 14px',
                                      height: '36px',
                                      cursor: 'pointer',
                                      fontWeight: 'bold',
                                      fontSize: '16px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0
                                    }}
                                    title={isOldIpUnlocked ? "Search old record" : "Need Higher Official"}
                                  >
                                    🔍
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleToggleOldIpLock}
                                    style={{
                                      borderRadius: '50%',
                                      border: isOldIpUnlocked ? '2.5px solid #10b981' : '2.5px solid #ef4444',
                                      backgroundColor: isOldIpUnlocked ? '#ecfdf5' : '#fef2f2',
                                      width: '36px',
                                      height: '36px',
                                      minWidth: '36px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      fontSize: '18px',
                                      padding: 0,
                                      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                                      flexShrink: 0,
                                      transition: 'all 0.2s ease-in-out'
                                    }}
                                    title={isOldIpUnlocked ? "Higher Official Authorized (Click to lock)" : "Need Higher Official (Click to authorize)"}
                                  >
                                    {isOldIpUnlocked ? '🔓' : '🔒'}
                                  </button>
                                </div>
                                {oldIpValidationError && (
                                  <div style={{ color: '#ef4444', fontSize: '11px', fontWeight: '600', marginTop: '3px', lineHeight: '1.2' }}>
                                    {oldIpValidationError}
                                  </div>
                                )}
                                {!isOldIpUnlocked ? (
                                  <div style={{ color: '#dc2626', fontSize: '11px', marginTop: '3px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span>🔒 Need Higher Official Authorization</span>
                                  </div>
                                ) : (
                                  <div style={{ color: '#059669', fontSize: '11px', marginTop: '3px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span>🔓 Higher Official Authorized</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        {isNewborn && (
                          <>
                            <div className="new-form-group" style={{ marginTop: '4px' }}>
                              <label className="new-form-label">
                                MOTHER'S IP NO *
                                {isSearchingMother && <span style={{ fontSize: '9px', textTransform: 'none' }}>Searching...</span>}
                              </label>
                              <input 
                                type="text" 
                                className="new-form-input"
                                ref={fieldRefs.motherIpNo} 
                                name="motherIpNo" 
                                value={motherIpNo} 
                                onChange={(e) => setMotherIpNo(e.target.value)} 
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleMotherLookup(motherIpNo);
                                  }
                                }}
                                onBlur={() => handleMotherLookup(motherIpNo)}
                                disabled={isFieldDisabled('motherIpNo')}
                                placeholder="e.g. 2026-16840" 
                                required 
                              />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                              <div className="new-form-group">
                                <label className="new-form-label">BABY GENDER *</label>
                                <select className="new-form-input" value={babyGender} onChange={(e) => setBabyGender(e.target.value)} required>
                                  <option value="">Select</option><option value="MALE">MALE</option><option value="FEMALE">FEMALE</option>
                                </select>
                              </div>
                              <div className="new-form-group">
                                <label className="new-form-label">CONFIRM GENDER *</label>
                                <select className="new-form-input" value={confirmGender} onChange={(e) => {
                                  setConfirmGender(e.target.value);
                                  if (babyGender && e.target.value === babyGender) setFormData(prev => ({ ...prev, gender: babyGender }));
                                  else setFormData(prev => ({ ...prev, gender: '' }));
                                }} required>
                                  <option value="">Confirm</option><option value="MALE">MALE</option><option value="FEMALE">FEMALE</option>
                                </select>
                              </div>
                            </div>
                          </>
                        )}

                        <div className="new-form-group">
                          <label className="new-form-label">
                            PATIENT NAME *
                            <label className="child-adm-box" onClick={() => handleNewbornToggle(!isNewborn)}>
                              Child Admission
                              <input 
                                type="checkbox" 
                                checked={isNewborn} 
                                onChange={(e) => handleNewbornToggle(e.target.checked)}
                                style={{ margin: 0, width: '22px', height: '22px', accentColor: '#16a34a' }}
                                onClick={(e) => e.stopPropagation()}
                              />
                            </label>
                          </label>
                          <input 
                            type="text" 
                            className="new-form-input"
                            ref={fieldRefs.patientName} 
                            name="patientName" 
                            value={formData.patientName} 
                            onChange={handleChange} 
                            onKeyDown={(e) => handleKeyDown(e, 'patientName')}
                            disabled={isFieldDisabled('patientName')}
                            required 
                          />
                          {formErrors.patientName && <span style={{ color: '#dc2626', fontSize: '9px' }}>Required</span>}
                        </div>

                        {!isNewborn && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                            <div className="new-form-group">
                              <label className="new-form-label">AGE *</label>
                              <input 
                                type="number" 
                                className="new-form-input"
                                ref={fieldRefs.age} 
                                name="age" 
                                value={formData.age} 
                                onChange={handleChange} 
                                onKeyDown={(e) => handleKeyDown(e, 'age')} 
                                disabled={isFieldDisabled('age')}
                                required 
                              />
                              {formErrors.age && <span style={{ color: '#dc2626', fontSize: '9px' }}>{formErrors.age}</span>}
                            </div>
                            <div className="new-form-group">
                              <label className="new-form-label">GENDER *</label>
                              <select 
                                className="new-form-input"
                                ref={fieldRefs.gender} 
                                name="gender" 
                                value={formData.gender} 
                                onChange={handleGenderChange} 
                                onKeyDown={(e) => handleKeyDown(e, 'gender')} 
                                disabled={isFieldDisabled('gender')}
                                required
                              >
                                <option value="">Select Gender</option>
                                <option value="MALE">MALE</option>
                                <option value="FEMALE">FEMALE</option>
                                <option value="TRANSGENDER">TRANSGENDER</option>
                              </select>
                              {formErrors.gender && <span style={{ color: '#dc2626', fontSize: '9px' }}>{formErrors.gender}</span>}
                            </div>
                          </div>
                        )}

                        <div className="new-form-group">
                          <label className="new-form-label">RELATION & NAME *</label>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <select 
                              className="new-form-input"
                              name="relationPrefix" 
                              ref={fieldRefs.relationPrefix}
                              value={formData.relationPrefix} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'relationPrefix')}
                              disabled={isFieldDisabled('relationPrefix')}
                              required
                              style={{ width: '35%' }}
                            >
                              <option value="">Prefix</option>
                              <option value="S/o">S/o</option><option value="W/o">W/o</option>
                              <option value="H/o">H/o</option><option value="D/o">D/o</option>
                              <option value="F/o">F/o</option><option value="C/o">C/o</option>
                              <option value="M/o">M/o</option>
                            </select>
                            <input 
                              type="text" 
                              className="new-form-input"
                              name="relativeName" 
                              ref={fieldRefs.relativeName}
                              value={formData.relativeName} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'relativeName')}
                              disabled={isFieldDisabled('relativeName')}
                              required
                              style={{ width: '65%' }}
                              placeholder="Enter Name"
                            />
                          </div>
                        </div>

                        {(!isNewborn && parseInt(formData.age, 10) === 0) && (
                          <div className="new-form-group" style={{ marginTop: '4px' }}>
                            <label className="new-form-label">
                              MOTHER'S IP NO *
                              {isSearchingMother && <span style={{ fontSize: '9px', textTransform: 'none' }}>Searching...</span>}
                            </label>
                            <input 
                              type="text" 
                              className="new-form-input"
                              ref={fieldRefs.motherIpNo} 
                              name="motherIpNo" 
                              value={motherIpNo} 
                              onChange={(e) => setMotherIpNo(e.target.value)} 
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleMotherLookup(motherIpNo);
                                }
                              }}
                              onBlur={() => handleMotherLookup(motherIpNo)}
                              disabled={isFieldDisabled('motherIpNo')}
                              placeholder="e.g. 2026-16840" 
                              required 
                            />
                          </div>
                        )}

                        {/* NEW BIRTH DETAILS SECTION */}
                        {isNewborn && (
                          <div style={{ marginTop: '12px' }}>
                            <div className="new-col-header green" style={{ fontSize: '13px', textAlign: 'center', padding: '6px' }}>BIRTH DETAILS</div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                              <div className="new-form-group">
                                <label className="new-form-label">DATE OF BIRTH *</label>
                                <input 
                                  type="date" 
                                  className="new-form-input"
                                  value={dateOfBirth} 
                                  onChange={(e) => setDateOfBirth(e.target.value)} 
                                  required 
                                />
                              </div>
                              <div className="new-form-group">
                                <label className="new-form-label">TIME OF BIRTH *</label>
                                <TimeInput12Hour
                                  value={timeOfBirth}
                                  onChange={(val) => setTimeOfBirth(val)}
                                  style={{ width: '100%', padding: '4px 8px', borderRadius: '2px', border: '1px solid #cbd5e1', fontSize: '18px', height: '34px', boxSizing: 'border-box' }}
                                />
                              </div>
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                              <div className="new-form-group">
                                <label className="new-form-label">BIRTH WEIGHT (KG) *</label>
                                <input 
                                  type="number" 
                                  step="0.001"
                                  className="new-form-input"
                                  value={birthWeight} 
                                  onChange={(e) => setBirthWeight(e.target.value)} 
                                  placeholder="e.g. 2.500"
                                  required 
                                />
                              </div>
                              <div className="new-form-group">
                                <label className="new-form-label">LENGTH (CM)</label>
                                <input 
                                  type="number" 
                                  className="new-form-input"
                                  value={babyLength} 
                                  onChange={(e) => setBabyLength(e.target.value)} 
                                  placeholder="e.g. 48"
                                />
                              </div>
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                              <div className="new-form-group">
                                <label className="new-form-label">DELIVERY TYPE *</label>
                                <select 
                                  className="new-form-input" 
                                  value={deliveryType} 
                                  onChange={(e) => setDeliveryType(e.target.value)} 
                                  required
                                >
                                  <option value="">Select</option>
                                  <option value="Normal">Normal</option>
                                  <option value="LSCS">LSCS</option>
                                </select>
                              </div>
                              <div className="new-form-group">
                                <label className="new-form-label">PLACE OF BIRTH</label>
                                <input 
                                  type="text" 
                                  className="new-form-input"
                                  value={placeOfBirth || "Government Hospital, Virudhachalam"} 
                                  readOnly
                                  style={{ backgroundColor: '#f1f5f9', color: '#64748b' }}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Column 2 */}
                    <div className="new-col">
                      <div className="new-col-header blue">IDENTITY & ADMISSION</div>
                      
                      <div className="col-content">
                        <div className="new-form-group">
                          <label className="new-form-label">
                            ADMISSION DATE & TIME *
                            <label className="edit-btn">
                              <input 
                                type="checkbox" 
                                checked={manualAdmissionDate} 
                                onChange={(e) => setManualAdmissionDate(e.target.checked)}
                                style={{ margin: 0 }}
                              /> EDIT
                            </label>
                          </label>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <input
                              type="date"
                              className="new-form-input"
                              name="admissionDate"
                              value={formData.admissionDate}
                              onChange={handleChange}
                              disabled={!manualAdmissionDate}
                              style={{ width: '55%', fontSize: '1.35rem', fontWeight: 'bold', color: '#1e3a8a' }}
                            />
                            <TimeInput12Hour
                              value={formData.admissionTime}
                              onChange={(val) => setFormData({ ...formData, admissionTime: val })}
                              disabled={!manualAdmissionDate}
                              style={{ width: '45%', padding: '4px', borderRadius: '2px', border: '1px solid #cbd5e1', fontSize: '1.35rem', fontWeight: 'bold', color: '#1e3a8a' }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div className="new-form-group">
                            <label className="new-form-label">INCOME PER MONTH *</label>
                            <input 
                              type="text" 
                              className="new-form-input"
                              ref={fieldRefs.income} 
                              name="income" 
                              value={formData.income} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'income')} 
                              disabled={isFieldDisabled('income')}
                              required 
                              placeholder="Income"
                            />
                          </div>
                          <div className="new-form-group">
                            <label className="new-form-label">AADHAR NO</label>
                            <input 
                              type="text" 
                              className="new-form-input"
                              ref={fieldRefs.aadharNo} 
                              name="aadharNo" 
                              value={formData.aadharNo} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'aadharNo')} 
                              disabled={isFieldDisabled('aadharNo')}
                              placeholder="XXXX XXXX XXXX" 
                              maxLength={14} 
                            />
                          </div>
                        </div>

                        <div className="new-form-group">
                          <label className="new-form-label">MOBILE NO</label>
                          <input 
                            type="tel" 
                            className="new-form-input"
                            ref={fieldRefs.mobileNo} 
                            name="mobileNo" 
                            value={formData.mobileNo} 
                            onChange={handleChange} 
                            onKeyDown={(e) => handleKeyDown(e, 'mobileNo')} 
                            disabled={isFieldDisabled('mobileNo')}
                            placeholder="Enter Mobile Number"
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div className="new-form-group">
                            <label className="new-form-label">CASE TYPE *</label>
                            <select 
                              className="new-form-input"
                              ref={fieldRefs.caseType} 
                              name="caseType" 
                              value={formData.caseType} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'caseType')} 
                              disabled={isFieldDisabled('caseType')}
                              required
                            >
                              <option value="">Select</option>
                              <option value="NON MLC">NON MLC</option>
                              <option value="MLC">MLC</option>
                            </select>
                          </div>
                          <div className="new-form-group">
                            <label className="new-form-label">AR NO</label>
                            <input 
                              type="text" 
                              className="new-form-input"
                              ref={fieldRefs.arNo} 
                              name="arNo" 
                              value={formData.arNo} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'arNo')} 
                              disabled={isFieldDisabled('arNo')}
                              required={formData.caseType === 'MLC'} 
                              placeholder="AR No"
                            />
                          </div>
                        </div>

                        <div className="new-form-group">
                          <label className="new-form-label">OP NO</label>
                          <input 
                            type="text" 
                            className="new-form-input"
                            ref={fieldRefs.opNo} 
                            name="opNo" 
                            value={formData.opNo || ''} 
                            onChange={handleChange} 
                            onKeyDown={(e) => handleKeyDown(e, 'opNo')} 
                            disabled={isFieldDisabled('opNo')}
                            placeholder="Enter OP No (Optional)" 
                          />
                        </div>
                      </div>
                    </div>

                    {/* Column 3 */}
                    <div className="new-col">
                      <div className="new-col-header purple">WARD & ADDRESS</div>
                      
                      <div className="col-content">
                        <div className="new-form-group">
                          <label className="new-form-label">
                            OCCUPATION
                            <label className="edit-btn">
                              <input 
                                type="checkbox" 
                                checked={manualOccupationEdit} 
                                onChange={(e) => setManualOccupationEdit(e.target.checked)}
                                disabled={isNewborn}
                                style={{ margin: 0 }}
                              /> EDIT
                            </label>
                          </label>
                          <input 
                            type="text" 
                            className="new-form-input"
                            name="occupation" 
                            value={formData.occupation} 
                            onChange={handleChange} 
                            readOnly={!manualOccupationEdit && !enableAllFields}
                            disabled={isFieldDisabled('occupation')}
                          />
                        </div>

                        <div className="new-form-group">
                          <label className="new-form-label">WARD NAME *</label>
                          <select 
                            className="new-form-input"
                            ref={fieldRefs.wardName} 
                            name="wardName" 
                            value={formData.wardName} 
                            onChange={handleChange} 
                            onKeyDown={(e) => handleKeyDown(e, 'wardName')} 
                            disabled={isFieldDisabled('wardName')}
                            required
                          >
                            <option value="">Select Ward</option>
                            <option value="Male Ward-1">Male Ward-1</option>
                            <option value="Male Ward-2">Male Ward-2</option>
                            <option value="Female Ward-1">Female Ward-1</option>
                            <option value="Female Ward-2">Female Ward-2</option>
                            <option value="Children Ward">Children Ward</option>
                            <option value="Labour Ward">Labour Ward</option>
                            <option value="Eye Ward">Eye Ward</option>
                            <option value="CMCHIS Male Ward">CMCHIS Male Ward</option>
                            <option value="CMCHIS Female Ward">CMCHIS Female Ward</option>
                            <option value="Dialysis Patient admitted in AE Ward">Dialysis Patient admitted in AE Ward</option>
                            <option value="PS Ward">PS Ward</option>
                            <option value="SNCU">SNCU</option>
                          </select>
                        </div>

                        <div className="new-col-header purple" style={{ marginTop: '4px', fontSize: '10px' }}>ADDRESS DETAILS</div>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                          <div className="new-form-group">
                            <label className="new-form-label">STATE *</label>
                            <select 
                              className="new-form-input"
                              ref={fieldRefs.state} 
                              name="state" 
                              value={formData.state} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'state')} 
                              disabled={isFieldDisabled('state')}
                              required
                            >
                              <option value="">Select State</option>
                              {indiaData.states.map(s => (
                                <option key={s.state} value={s.state}>{s.state}</option>
                              ))}
                            </select>
                          </div>

                          <div className="new-form-group">
                            <label className="new-form-label">DISTRICT *</label>
                            <select 
                              className="new-form-input"
                              ref={fieldRefs.district} 
                              name="district" 
                              value={formData.district} 
                              onChange={handleChange} 
                              onKeyDown={(e) => handleKeyDown(e, 'district')} 
                              disabled={isFieldDisabled('district')}
                              required
                            >
                              <option value="">Select District</option>
                              {formData.state && (indiaData.states.find(s => s.state === formData.state)?.districts || []).map(d => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div className="new-form-group">
                            <label className="new-form-label">TALUK *</label>
                            <CustomDropdown
                              ref={fieldRefs.taluk}
                              name="taluk"
                              value={formData.taluk}
                              onChange={handleChange}
                              options={TALUKS_BY_DISTRICT[formData.district] || TALUKS_BY_DISTRICT["Cuddalore"]}
                              placeholder="Enter Taluk..."
                              onKeyDown={(e) => handleKeyDown(e, 'taluk')}
                              onFocusNext={() => fieldRefs.village.current && fieldRefs.village.current.focus()}
                              disabled={isFieldDisabled('taluk')}
                              required
                              className="new-form-input"
                              style={{ border: 'none', padding: 0 }}
                            />
                          </div>

                          <div className="new-form-group">
                            <label className="new-form-label">VILLAGE / TOWN *</label>
                            <CustomDropdown
                              ref={fieldRefs.village}
                              name="village"
                              value={formData.village}
                              onChange={handleChange}
                              options={VILLAGES_BY_TALUK[formData.taluk] || []}
                              placeholder="Enter Village / Town..."
                              onKeyDown={(e) => handleKeyDown(e, 'village')}
                              onFocusNext={() => fieldRefs.street.current && fieldRefs.street.current.focus()}
                              disabled={isFieldDisabled('village')}
                              required
                              className="new-form-input"
                              style={{ border: 'none', padding: 0 }}
                            />
                          </div>
                        </div>

                        <div className="new-form-group">
                          <label className="new-form-label">STREET / BOX *</label>
                          <CustomDropdown
                            ref={fieldRefs.street}
                            name="street"
                            value={formData.street}
                            onChange={handleChange}
                            options={STREETS}
                            placeholder="Enter Street / Box..."
                            onKeyDown={(e) => handleKeyDown(e, 'street')}
                            onFocusNext={() => fieldRefs.submit.current && fieldRefs.submit.current.focus()}
                            disabled={isFieldDisabled('street')}
                            required
                            className="new-form-input"
                            style={{ border: 'none', padding: 0 }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="new-form-footer">
                    <button 
                      type="button" 
                      className="new-btn-cancel" 
                      onClick={() => {
                        if (isReadmissionMode) {
                          setIsReadmissionMode(false);
                          handleNewAdmission();
                        } else {
                          window.history.back();
                        }
                      }}
                    >
                      ✖ Cancel {isReadmissionMode && '(மறு அனுமதி ரத்து)'}
                    </button>
                    {isReadmissionMode ? (
                      <button 
                        type="submit" 
                        ref={fieldRefs.submit} 
                        className="new-btn-save" 
                        style={{ backgroundColor: '#6b21a8' }}
                        disabled={isSubmitting}
                      >
                        ✓ {isSubmitting ? 'Re-admitting...' : 'Confirm Re-Admission & Save (மறு அனுமதி உறுதிப்படுத்து)'}
                      </button>
                    ) : (
                      <button 
                        type="submit" 
                        ref={fieldRefs.submit} 
                        className="new-btn-save" 
                        onClick={() => setPrintImmediately(true)}
                        disabled={isSubmitting || (isNewborn ? false : isFieldDisabled('street'))}
                      >
                        🖨️ {isSubmitting ? 'Submitting...' : 'Save & Print'}
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Edit Patient Modal */}
      {showEditModal && editingPatient && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '0.5rem', width: '100%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', padding: '2rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' }}>
            <h2 style={{ marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem', color: '#1e293b' }}>
              Edit Patient: {editingPatient.patientId}
            </h2>
            <form onSubmit={handleUpdatePatient}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>

                {/* Patient ID — editable only when Higher Official grants access */}
                <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    Patient ID
                    {patientIdEditAllowed ? (
                      <span style={{ display: 'inline-block', backgroundColor: '#fef3c7', color: '#92400e', fontSize: '0.72rem', fontWeight: '600', padding: '0.15rem 0.5rem', borderRadius: '0.25rem', border: '1px solid #fcd34d' }}>
                        ⚠ Changing this will update all linked records
                      </span>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#fee2e2', color: '#dc2626', fontSize: '0.72rem', fontWeight: '600', padding: '0.15rem 0.5rem', borderRadius: '0.25rem', border: '1px solid #fca5a5' }}>
                        🔒 Locked — Higher Official access required
                      </span>
                    )}
                  </label>
                  {patientIdEditAllowed ? (
                    <input
                      type="text"
                      value={editFormData.patientId}
                      onChange={(e) => setEditFormData({...editFormData, patientId: e.target.value})}
                      required
                      className="search-input"
                      style={{
                        width: '100%', padding: '0.6rem', borderRadius: '0.5rem',
                        border: editFormData.patientId !== editingPatient.patientId ? '2px solid #f59e0b' : '1px solid var(--border-color)',
                        fontWeight: editFormData.patientId !== editingPatient.patientId ? '700' : '400',
                        color: editFormData.patientId !== editingPatient.patientId ? '#92400e' : 'inherit',
                        backgroundColor: editFormData.patientId !== editingPatient.patientId ? '#fffbeb' : 'white'
                      }}
                    />
                  ) : (
                    <input
                      type="text"
                      value={editFormData.patientId}
                      readOnly
                      required
                      className="search-input"
                      title="Patient ID editing is currently locked. Contact the Higher Official to enable access."
                      style={{
                        width: '100%', padding: '0.6rem', borderRadius: '0.5rem',
                        cursor: 'not-allowed',
                        border: '1px solid #fca5a5',
                        color: '#9ca3af',
                        backgroundColor: '#f9fafb'
                      }}
                    />
                  )}
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Name</label>
                  <input type="text" value={editFormData.patientName} onChange={(e) => setEditFormData({...editFormData, patientName: e.target.value})} required className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>OP No</label>
                  <input type="text" value={editFormData.opNo || ''} onChange={(e) => setEditFormData({...editFormData, opNo: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Age</label>
                  <input type="number" value={editFormData.age} onChange={(e) => setEditFormData({...editFormData, age: e.target.value})} required className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Gender</label>
                  <select value={editFormData.gender} onChange={(e) => setEditFormData({...editFormData, gender: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
                    <option value="">Select</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="TRANSGENDER">Transgender</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Case Type</label>
                  <select value={editFormData.caseType} onChange={(e) => setEditFormData({...editFormData, caseType: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
                    <option value="NON MLC">NON MLC</option>
                    <option value="MLC">MLC</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>AR No</label>
                  <input type="text" value={editFormData.arNo} onChange={(e) => setEditFormData({...editFormData, arNo: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} disabled={editFormData.caseType !== 'MLC'} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Aadhar No</label>
                  <input type="text" value={editFormData.aadharNo} onChange={(e) => setEditFormData({...editFormData, aadharNo: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Mobile No</label>
                  <input type="text" value={editFormData.mobileNo} onChange={(e) => setEditFormData({...editFormData, mobileNo: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Ward Name</label>
                  <select value={editFormData.wardName} onChange={(e) => setEditFormData({...editFormData, wardName: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} required>
                    <option value="">Select Ward</option>
                    {ALLOWED_WARDS.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Relation Name</label>
                  <input type="text" value={editFormData.motherName} onChange={(e) => setEditFormData({...editFormData, motherName: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Occupation</label>
                  <input type="text" value={editFormData.occupation} onChange={(e) => setEditFormData({...editFormData, occupation: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Income</label>
                  <input type="text" value={editFormData.income} onChange={(e) => setEditFormData({...editFormData, income: e.target.value})} className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                  <label>Address</label>
                  <textarea value={editFormData.address} onChange={(e) => setEditFormData({...editFormData, address: e.target.value})} rows="3" className="search-input" style={{ width: '100%', padding: '0.6rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}></textarea>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowEditModal(false)} style={{ padding: '0.75rem 1.5rem', border: '1px solid #cbd5e1', backgroundColor: 'white', borderRadius: '0.5rem', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                <button type="submit"  style={{ padding: '0.75rem 1.5rem', border: 'none', backgroundColor: 'var(--primary)', color: 'white', borderRadius: '0.5rem', cursor: 'pointer', fontWeight: '500' }}>
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print-Only A4 Portrait Discharge Record Register */}
      <div className="register-print-page">
        <style>{`
          @media print {
            .dashboard-wrapper {
              display: block !important;
              min-height: 0 !important;
              background-color: white !important;
            }
            .sidebar, .modal-overlay, .no-print, .hamburger-btn, .sidebar-overlay {
              display: none !important;
            }
            .printing-register .main-content {
              display: none !important;
            }
            .register-print-page {
              display: none !important;
            }
            .printing-register .register-print-page {
              display: block !important;
              width: 210mm !important;
              height: 297mm !important;
              margin: 0 !important;
              padding: 15mm 15mm !important;
              box-sizing: border-box;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif !important;
              background-color: white !important;
              color: black !important;
              position: relative !important;
            }
            @page {
              size: portrait !important;
              margin: 0 !important;
            }
            body {
              background-color: white !important;
              color: black !important;
              margin: 0 !important;
              padding: 0 !important;
            }
          }
          .register-print-page {
            display: none;
          }
          .register-header {
            text-align: center;
            margin-bottom: 20px;
            border-bottom: 2px solid black;
            padding-bottom: 10px;
          }
          .register-header h1 {
            font-size: 18px;
            font-weight: bold;
            margin: 0 0 5px 0;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .register-header h2 {
            font-size: 15px;
            font-weight: bold;
            margin: 0;
            text-transform: uppercase;
          }
          .register-meta {
            display: grid;
            grid-template-columns: 1fr 1fr;
            font-size: 11px;
            margin-bottom: 15px;
            row-gap: 5px;
          }
          .register-meta div {
            display: flex;
          }
          .register-meta span.label {
            font-weight: bold;
            min-width: 130px;
          }
          .register-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
            margin-top: 10px;
          }
          .register-table th, .register-table td {
            border: 1px solid black !important;
            padding: 6px 8px !important;
            text-align: left;
          }
          .register-table th {
            background-color: #f2f2f2 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            font-weight: bold;
          }
          .register-footer {
            position: absolute;
            bottom: 15mm;
            left: 15mm;
            right: 15mm;
            font-size: 11px;
          }
          .register-footer-signatures {
            display: grid;
            grid-template-columns: 1.2fr 1.3fr;
            column-gap: 20px;
            row-gap: 40px;
            margin-top: 25px;
            margin-bottom: 20px;
          }
          .signature-line {
            border-top: 1px dashed black;
            padding-top: 5px;
            text-align: center;
            font-weight: 500;
          }
        `}</style>

        <div className="register-header">
          <h1>Government Hospital, Virudhachalam</h1>
          <h2>Discharge Record Register</h2>
        </div>

        <div className="register-meta">
          <div>
            <span className="label">Discharge Date From:</span>
            <span>{getDischargeDateRange().from ? formatDateDDMMYYYY(getDischargeDateRange().from) : '___________'}</span>
          </div>
          <div>
            <span className="label">Discharge Date To:</span>
            <span>{getDischargeDateRange().to ? formatDateDDMMYYYY(getDischargeDateRange().to) : '___________'}</span>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <span className="label">Generated On:</span>
            <span>{getFormattedGeneratedOn()}</span>
          </div>
        </div>

        <table className="register-table">
          <thead>
            <tr>
              <th style={{ width: '12%' }}>Discharge No.</th>
              <th style={{ width: '15%' }}>Patient ID</th>
              <th style={{ width: '43%' }}>Name & Relation Name</th>
              <th style={{ width: '15%' }}>Admission Date</th>
              <th style={{ width: '15%' }}>Discharge Date</th>
            </tr>
          </thead>
          <tbody>
            {getFilteredRegisterRecords().length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>
                  No discharge records match the selected filters.
                </td>
              </tr>
            ) : (
              getFilteredRegisterRecords().map((record, index) => (
                <tr key={index}>
                  <td style={{ fontWeight: 'bold' }}>{record.dischargeNumber || 'N/A'}</td>
                  <td>{record.customPatientId || record.patient?.patientId}</td>
                  <td>
                    {record.patientName} {record.motherName ? `(${record.motherName})` : ''}
                  </td>
                  <td>{formatDateDDMMYYYY(record.admissionDate)}</td>
                  <td>{formatDateDDMMYYYY(record.dischargeDate)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="register-footer">
          <div style={{ fontWeight: 'bold', marginBottom: '15px' }}>
            Total Records : {getFilteredRegisterRecords().length}
          </div>

          <div className="register-footer-signatures">
            <div className="signature-line">Prepared By</div>
            <div className="signature-line">Medical Records Technician</div>
            <div className="signature-line" style={{ gridColumn: '1 / -1', width: '60%', margin: '0 auto' }}>
              Chief Civil Surgeon & Medical Officer
            </div>
          </div>

          <div style={{ textAlign: 'right', fontWeight: 'bold', marginTop: '10px' }}>
            Page No. : 1
          </div>
        </div>
      </div>

    

{showDuplicateSearchModal && (
        <div 
          className="no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '1.25rem'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDuplicateSearchModal(false);
          }}
        >
          <div 
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              width: '96vw',
              maxWidth: '1400px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
              overflow: 'hidden',
              border: '1px solid #e2e8f0'
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.75rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#1e293b',
              color: '#ffffff'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  backgroundColor: '#4f46e5',
                  padding: '0.55rem',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Copy size={22} color="#ffffff" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    Duplicate Search (நகல் தேடல்)
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#3b82f6', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: '600' }}>
                      🔒 View Only
                    </span>
                    <span style={{ fontSize: '0.75rem', backgroundColor: '#059669', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: '600' }}>
                      வரிசை: இறங்கு வரிசை Z-A, 10,9,8,7,6...
                    </span>
                  </h3>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>
                    தேர்ந்தெடுத்த field-ல் உள்ள நகல் பதிவுகளை உடனுக்குடன் கண்டறியும் வசதி (அசல் தரவு மாற்றப்படாது / அழிக்கப்படாது)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDuplicateSearchModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Close Modal"
              >
                <X size={24} />
              </button>
            </div>

            {/* Module Switcher Tabs */}
            <div style={{
              display: 'flex',
              gap: '0.5rem',
              padding: '0.75rem 1.75rem',
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
              flexWrap: 'wrap'
            }}>
              {[
                { key: 'ACTIVE_PATIENTS', label: '1. Active Patients (தற்போதுள்ள நோயாளிகள்)' },
                { key: 'RECORDS', label: '2. Patient Records (அனைத்து சேர்க்கை பதிவுகள்)' },
                { key: 'DISCHARGE_RECORDS', label: '3. Discharge Records (டிஸ்சார்ஜ் பதிவுகள்)' }
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setDuplicateSearchModule(tab.key);
                    if (duplicateSearchValue.trim()) {
                      setTimeout(() => handleExecuteDuplicateSearch(), 50);
                    }
                  }}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '6px',
                    border: duplicateSearchModule === tab.key ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                    backgroundColor: duplicateSearchModule === tab.key ? '#eef2ff' : '#ffffff',
                    color: duplicateSearchModule === tab.key ? '#4338ca' : '#475569',
                    fontWeight: duplicateSearchModule === tab.key ? '700' : '500',
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Form */}
            <form 
              onSubmit={handleExecuteDuplicateSearch}
              style={{
                padding: '1.25rem 1.75rem',
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                gap: '1rem',
                alignItems: 'flex-end',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: '220px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#334155' }}>
                  Select Search Field (27 Fields)
                </label>
                <select
                  value={duplicateSearchField}
                  onChange={(e) => setDuplicateSearchField(e.target.value)}
                  style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    backgroundColor: '#ffffff',
                    color: '#1e293b',
                    fontWeight: '500'
                  }}
                >
                  {DUPLICATE_SEARCH_FIELDS.map(f => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flexGrow: 1, minWidth: '260px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#334155' }}>
                  Search Value (தேட வேண்டிய மதிப்பு)
                </label>
                <input
                  type="text"
                  value={duplicateSearchValue}
                  onChange={(e) => setDuplicateSearchValue(e.target.value)}
                  placeholder={`Enter ${duplicateSearchField} value (e.g. 9843422848, 2026-1001, etc.)...`}
                  style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    color: '#1e293b'
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="submit"
                  disabled={loadingDuplicateSearch}
                  style={{
                    padding: '0.65rem 1.4rem',
                    backgroundColor: '#4f46e5',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '0.9rem',
                    fontWeight: '600',
                    cursor: loadingDuplicateSearch ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Search size={17} />
                  {loadingDuplicateSearch ? 'Searching...' : 'Search / தேடு'}
                </button>
                <button
                  type="button"
                  onClick={handleResetDuplicateSearch}
                  style={{
                    padding: '0.65rem 1.1rem',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '0.9rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <RotateCcw size={17} />
                  Reset / மீட்டமை
                </button>
              </div>
            </form>

            {/* Duplicate Count & Status Banner */}
            {duplicateSearchCount !== null && (
              <div style={{
                padding: '0.75rem 1.75rem',
                backgroundColor: duplicateSearchCount > 0 ? '#fef3c7' : '#f1f5f9',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{
                    backgroundColor: duplicateSearchCount > 1 ? '#dc2626' : (duplicateSearchCount === 1 ? '#d97706' : '#64748b'),
                    color: '#ffffff',
                    fontWeight: '700',
                    fontSize: '0.85rem',
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px'
                  }}>
                    Duplicate Count: {duplicateSearchCount} record{duplicateSearchCount !== 1 ? 's' : ''} found
                  </span>
                  <span style={{ fontSize: '0.9rem', color: '#334155' }}>
                    Field: <strong>{duplicateSearchedQuery?.field}</strong> | Value: "<strong>{duplicateSearchedQuery?.value}</strong>"
                  </span>
                </div>
                <span style={{ fontSize: '0.825rem', color: '#166534', fontWeight: '600', backgroundColor: '#dcfce7', padding: '0.2rem 0.6rem', borderRadius: '4px' }}>
                  ✓ வரிசை: இறங்கு வரிசை Z-A, 10,9,8,7,6...
                </span>
              </div>
            )}

            {/* Results Table Area (Strict View Only) */}
            <div style={{ flexGrow: 1, overflowY: 'auto', padding: '1rem 1.75rem' }}>
              {loadingDuplicateSearch ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 1rem', gap: '1rem' }}>
                  <div style={{ width: '36px', height: '36px', border: '3px solid #cbd5e1', borderTop: '3px solid #4f46e5', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                  <span style={{ fontWeight: '600', color: '#475569' }}>Searching for duplicate records across {duplicateSearchModule}...</span>
                </div>
              ) : duplicateSearchResults.length > 0 ? (
                <DragScrollContainer>
                  <table className="records-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', whiteSpace: 'nowrap', fontSize: '0.875rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                        {DUPLICATE_SEARCH_FIELDS.map(f => (
                          <th 
                            key={f} 
                            style={{ 
                              padding: '0.85rem 1rem', 
                              backgroundColor: duplicateSearchField === f ? '#fef3c7' : '#f1f5f9',
                              color: duplicateSearchField === f ? '#92400e' : '#1e293b',
                              fontWeight: '700',
                              borderRight: '1px solid #e2e8f0'
                            }}
                          >
                            {f}
                            {duplicateSearchField === f && ' ★'}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {duplicateSearchResults.map((rec, idx) => (
                        <tr key={rec.id || idx} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: '700', color: '#1e40af' }}>{rec.patientId || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: '600' }}>{rec.patientName || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.age ?? '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.gender || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.caseType || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.arNo || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.aadharNo || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: duplicateSearchField === 'Mobile' ? '700' : 'normal', backgroundColor: duplicateSearchField === 'Mobile' ? '#fef9c3' : undefined }}>{rec.mobileNo || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.wardName || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.admissionDate || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.admissionTime ? formatTime12Hour(rec.admissionTime) : '—'}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#b45309', fontWeight: '600' }}>{rec.dischargeNumber || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.dischargeDate || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.dischargeTime ? formatTime12Hour(rec.dischargeTime) : '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.occupation || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.income || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.motherName || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.motherIpNo || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.isNewborn ? (rec.gender || '—') : '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.dateOfBirth || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.timeOfBirth || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.birthWeight || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.babyLength || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.headCircumference || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.deliveryType || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.placeOfBirth || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem' }}>{rec.address || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </DragScrollContainer>
              ) : duplicateSearchCount === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <p style={{ fontSize: '1.1rem', fontWeight: '600', margin: '0 0 0.5rem 0' }}>எந்த நகல் பதிவும் காணப்படவில்லை (No duplicate records found)</p>
                  <p style={{ fontSize: '0.9rem', margin: 0 }}>The searched value is unique or does not exist in {duplicateSearchModule}.</p>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <p style={{ fontSize: '1rem', fontWeight: '500', margin: 0 }}>
                    Select a field and enter a value above to search for duplicate records across all entries.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.75rem',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#f8fafc'
            }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b', fontStyle: 'italic' }}>
                🔒 View-Only Mode: நோயாளிகளின் அசல் தரவு எந்த வகையிலும் மாற்றப்படவோ அழிக்கப்படவோ மாட்டாது.
              </span>
              <button
                type="button"
                onClick={() => setShowDuplicateSearchModal(false)}
                style={{
                  padding: '0.5rem 1.25rem',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '0.9rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Close (மூடு)
              </button>
            </div>
          </div>
        </div>
      )}


      {/* FULL PATIENT DETAILS POPUP MODAL (8 Categorized Cards matching reference design) */}
      {isFullDetailsModalOpen && selectedPatientForFullDetails && (
        <div 
          className="no-print"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 999999,
            padding: '1rem'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFullDetailsModalOpen(false);
          }}
        >
          <div 
            id="full-patient-details-printable"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              width: '95vw',
              maxWidth: '1250px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
              overflow: 'hidden',
              border: '1px solid #cbd5e1'
            }}
          >
            {/* Modal Header */}
            <div style={{
              backgroundColor: '#1e3a8a',
              color: '#ffffff',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '2px solid #1d4ed8'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={{ fontSize: '1.25rem' }}>👤</span>
                <span style={{ fontWeight: '800', fontSize: '1.2rem', letterSpacing: '0.5px' }}>
                  Full Patient Details - {selectedPatientForFullDetails.patientId || selectedPatientForFullDetails.customPatientId || selectedPatientForFullDetails.id || 'N/A'}
                </span>
                {loadingFullDetails && (
                  <span style={{ fontSize: '0.85rem', color: '#bfdbfe', marginLeft: '1rem', fontStyle: 'italic' }}>
                    Loading latest records...
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsFullDetailsModalOpen(false)}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '1.3rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.2s'
                }}
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Modal Body: 8 Categorized Cards */}
            <div style={{
              padding: '1.25rem',
              overflowY: 'auto',
              flex: 1,
              backgroundColor: '#f8fafc',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
              gap: '1rem',
              alignContent: 'start'
            }}>
              {/* Card 1: Patient Information (Blue) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bfdbfe', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(59, 130, 246, 0.08)' }}>
                <div style={{ backgroundColor: '#eff6ff', borderBottom: '1.5px solid #bfdbfe', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#1e40af', fontSize: '0.95rem' }}>
                  Patient Information
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Patient ID:</span><span style={{ fontWeight: '700', color: '#0f172a' }}>{selectedPatientForFullDetails.patientId || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Patient Name:</span><span style={{ fontWeight: '700', color: '#0f172a' }}>{selectedPatientForFullDetails.patientName || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Age / Gender:</span><span style={{ fontWeight: '700', color: '#0f172a' }}>{selectedPatientForFullDetails.age || '—'} / {selectedPatientForFullDetails.gender || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Aadhaar Number:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.aadharNo || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Mobile Number:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.mobileNo || selectedPatientForFullDetails.mobile || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Address:</span><span style={{ fontWeight: '600', color: '#0f172a', textAlign: 'right', maxWidth: '60%' }}>{selectedPatientForFullDetails.address || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Village / Town:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.villageOrTown || 'Virudhachalam'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Taluk:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.taluk || 'Virudhachalam'}</span></div>
                </div>
              </div>

              {/* Card 2: Admission Details (Green) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bbf7d0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(34, 197, 94, 0.08)' }}>
                <div style={{ backgroundColor: '#f0fdf4', borderBottom: '1.5px solid #bbf7d0', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#15803d', fontSize: '0.95rem' }}>
                  Admission Details
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Admission Date:</span><span style={{ fontWeight: '700', color: '#0f172a' }}>{formatDateDDMMYYYY(selectedPatientForFullDetails.admissionDate)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Admission Time:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{formatTime12Hour(selectedPatientForFullDetails.admissionTime) || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Admission Type:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.admissionType || 'Emergency / Routine'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Case Type:</span><span style={{ fontWeight: '700', color: selectedPatientForFullDetails.caseType === 'MLC' ? '#b91c1c' : '#0f172a' }}>{selectedPatientForFullDetails.caseType || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Ward:</span><span style={{ fontWeight: '700', color: '#15803d' }}>{selectedPatientForFullDetails.wardName || selectedPatientForFullDetails.ward || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Bed Number:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.bedNumber || selectedPatientForFullDetails.bedNo || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Doctor:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.doctor || 'Dr. Duty Medical Officer'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Source / Referred From:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.referredFrom || 'Direct Admission'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Initial Diagnosis:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.diagnosis || 'Clinical Assessment'}</span></div>
                </div>
              </div>

              {/* Card 3: Personal Details (Pink) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fbcfe8', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(244, 114, 182, 0.08)' }}>
                <div style={{ backgroundColor: '#fdf2f8', borderBottom: '1.5px solid #fbcfe8', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#be185d', fontSize: '0.95rem' }}>
                  Personal Details
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Occupation:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.occupation || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Annual Income:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.income ? ('₹' + selectedPatientForFullDetails.income) : '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Religion:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.religion || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Community:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.community || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Education:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.education || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Marital Status:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.maritalStatus || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Father Name:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.fatherName || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Mother Name:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.motherName || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Spouse Name:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.spouseName || '—'}</span></div>
                </div>
              </div>

              {/* Card 4: Discharge Details (Yellow) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #fde68a', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(234, 179, 8, 0.08)' }}>
                <div style={{ backgroundColor: '#fffbeb', borderBottom: '1.5px solid #fde68a', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#b45309', fontSize: '0.95rem' }}>
                  Discharge Details
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Discharge Date:</span><span style={{ fontWeight: '700', color: '#0f172a' }}>{formatDateDDMMYYYY(selectedPatientForFullDetails.dischargeDate) || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Discharge Time:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{formatTime12Hour(selectedPatientForFullDetails.dischargeTime) || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Discharge Number:</span><span style={{ fontWeight: '700', color: '#b45309' }}>{selectedPatientForFullDetails.dischargeNumber || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Discharge Status:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.dischargeStatus || (selectedPatientForFullDetails.dischargeDate ? 'Discharged' : 'Admitted / In Treatment')}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Discharge Type:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.dischargeType || (selectedPatientForFullDetails.dischargeDate ? 'Normal Discharge' : '—')}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Final Diagnosis:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.finalDiagnosis || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Advice on Discharge:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.advice || 'Follow up after 2 weeks'}</span></div>
                </div>
              </div>

              {/* Card 5: Mother / Baby Details (Lavender) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e9d5ff', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(168, 85, 247, 0.08)' }}>
                <div style={{ backgroundColor: '#faf5ff', borderBottom: '1.5px solid #e9d5ff', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#7e22ce', fontSize: '0.95rem' }}>
                  Mother / Baby Details (If applicable)
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Mother Name:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.motherName || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Mother Admission IP No:</span><span style={{ fontWeight: '700', color: '#7e22ce' }}>{selectedPatientForFullDetails.motherIpNo || selectedPatientForFullDetails.motherAdmissionIpNo || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Baby Gender:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.babyGender || (selectedPatientForFullDetails.isNewborn ? selectedPatientForFullDetails.gender : '—')}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Date of Birth:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.dateOfBirth ? formatDateDDMMYYYY(selectedPatientForFullDetails.dateOfBirth) : '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Time of Birth:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{formatTime12Hour(selectedPatientForFullDetails.timeOfBirth) || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Birth Weight:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.birthWeight ? (selectedPatientForFullDetails.birthWeight + ' Kg') : '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Length:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.babyLength || selectedPatientForFullDetails.length ? (selectedPatientForFullDetails.babyLength || selectedPatientForFullDetails.length) + ' cm' : '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Delivery Type:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.deliveryType || '—'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Place of Birth:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.placeOfBirth || 'Govt. Hospital, Virudhachalam'}</span></div>
                </div>
              </div>

              {/* Card 6: Other Information (Teal/Light Blue) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #bae6fd', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(14, 165, 233, 0.08)' }}>
                <div style={{ backgroundColor: '#f0f9ff', borderBottom: '1.5px solid #bae6fd', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#0369a1', fontSize: '0.95rem' }}>
                  Other Information
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Investigation Details:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>Available</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Procedure Details:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>Available</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>CMCHIS Details:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.caseType === 'CMCHIS' ? 'Applicable' : 'Not Applicable'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Diet Details:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.dietType || 'Normal Diet'}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Re-Admission:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>No</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Linked Records:</span><span style={{ fontWeight: '700', color: '#0284c7' }}>View</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>AR Number:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>{selectedPatientForFullDetails.arNo || '—'}</span></div>
                </div>
              </div>

              {/* Card 7: Treatment Details (Mint Green) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #a7f3d0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(16, 185, 129, 0.08)' }}>
                <div style={{ backgroundColor: '#ecfdf5', borderBottom: '1.5px solid #a7f3d0', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#047857', fontSize: '0.95rem' }}>
                  Treatment Details
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Treatment Given:</span><span style={{ fontWeight: '600', color: '#0f172a', textAlign: 'right' }}>IV Fluids, Prescribed Antibiotics, Analgesics</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Surgery / Procedure:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>Clinical Management</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Consultation:</span><span style={{ fontWeight: '600', color: '#0f172a' }}>Duty MO, Specialist</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748b', fontWeight: '600' }}>Outcome:</span><span style={{ fontWeight: '700', color: '#047857' }}>{selectedPatientForFullDetails.dischargeDate ? 'Recovered / Improved' : 'Stable'}</span></div>
                </div>
              </div>

              {/* Card 8: Additional Notes (Gray/Rose) */}
              <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 4px rgba(100, 116, 139, 0.08)' }}>
                <div style={{ backgroundColor: '#f8fafc', borderBottom: '1.5px solid #e2e8f0', padding: '0.5rem 0.85rem', fontWeight: '800', color: '#475569', fontSize: '0.95rem' }}>
                  Additional Notes
                </div>
                <div style={{ padding: '0.75rem 0.85rem', fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ color: '#334155', lineHeight: '1.4' }}>
                    <strong>Notes:</strong> Patient advised regular follow-up and care. Bring all previous admission reports and discharge summary during review.
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', fontStyle: 'italic', marginTop: '0.25rem' }}>
                    Government Hospital, Virudhachalam • Cuddalore District
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="no-print" style={{
              backgroundColor: '#ffffff',
              padding: '0.85rem 1.25rem',
              borderTop: '1px solid #cbd5e1',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem'
            }}>
              <button
                type="button"
                onClick={() => window.print()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.55rem 1.35rem',
                  fontSize: '0.92rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(37, 99, 235, 0.25)'
                }}
              >
                <span>🖨️</span> Print
              </button>
              <button
                type="button"
                onClick={() => setIsFullDetailsModalOpen(false)}
                style={{
                  backgroundColor: '#e2e8f0',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '0.55rem 1.35rem',
                  fontSize: '0.92rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

</div>
  );
};

const DietListSection = ({ activePatients, isPatientInActiveList, isTrueActivePatient }) => {
  const [selectedDate, setSelectedDate] = React.useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  
  const [patients, setPatients] = React.useState([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [savingId, setSavingId] = React.useState(null);
  const [isSendingEmail, setIsSendingEmail] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [isPrinting, setIsPrinting] = React.useState(false);
  const [activeContractorModal, setActiveContractorModal] = React.useState(null); // null, 1, 2, 3, 4, 5, 'ALL'
  const [showMonthlySheetModal, setShowMonthlySheetModal] = React.useState(false);
  const [showSupplierModal, setShowSupplierModal] = React.useState(false);
  const [supplierModalTab, setSupplierModalTab] = React.useState('assignment'); // 'assignment' | 'contractors'
  const [contractorsList, setContractorsList] = React.useState(() => getStoredContractors());
  const [dietItemsList, setDietItemsList] = React.useState(() => getStoredDietItems());
  const rowsPerPage = 50;

  const handleSendEmail = async () => {
    setIsSendingEmail(true);
    try {
      const payloadList = Array.isArray(patients) && patients.length > 0 ? patients.map(p => ({
        patientId: p.patientId,
        patientName: p.patientName,
        wardName: p.wardName,
        age: p.age,
        gender: p.gender,
        admissionDate: p.admissionDate,
        admissionTime: p.admissionTime,
        dietRequired: p.dietRequired,
        selfFood: p.selfFood,
        eggRequired: p.eggRequired,
        dietRemarks: p.dietRemarks
      })) : null;

      const response = await fetch(`${API_BASE_URL}/api/patients/send-diet-email?date=${selectedDate}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: payloadList ? JSON.stringify(payloadList) : undefined
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to send email');
      }
      alert('Diet report PDF successfully generated and emailed to rajaji.gh@gmail.com and viruthachalamgh@gmail.com!');
    } catch (err) {
      alert('Error sending email: ' + err.message);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const parseDateRobust = (dateStr) => {
    if (!dateStr) return null;
    if (typeof dateStr !== 'string') return new Date(dateStr);
    const ymdMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
      return new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10));
    }
    if (dateStr.match(/^\d{2}-\d{2}-\d{4}$/)) {
      const [day, month, year] = dateStr.split('-');
      return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  };

  const parseTime24 = (timeStr) => {
    if (!timeStr) return 0;
    const isPM = timeStr.toLowerCase().includes('pm');
    const isAM = timeStr.toLowerCase().includes('am');
    const parts = timeStr.replace(/[^0-9:]/g, '').split(':').map(Number);
    let hh = parts[0] || 0;
    let mm = parts[1] || 0;
    if (isPM && hh !== 12) hh += 12;
    if (isAM && hh === 12) hh = 0;
    return hh * 60 + mm;
  };

  const getDietStartDate = (p) => {
    if (!p) return null;
    const admDate = parseDateRobust(p.admissionDate);
    if (!admDate) return null;
    admDate.setHours(0, 0, 0, 0);
    const mins = parseTime24(p.admissionTime);
    const addDays = mins >= 840 ? 2 : 1;
    admDate.setDate(admDate.getDate() + addDays);
    return admDate;
  };

  const formatTime12Hour = (timeStr) => {
    if (!timeStr) return '';
    const cleanStr = String(timeStr).trim();
    if (cleanStr.toLowerCase().includes('am') || cleanStr.toLowerCase().includes('pm')) {
      return cleanStr;
    }
    const parts = cleanStr.split(':');
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1] || '00';
    if (isNaN(hours)) return timeStr;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = hours < 10 ? '0' + hours : hours;
    return `${strHours}:${minutes} ${ampm}`;
  };

  const isEggAllowed = (wardName) => {
    if (!wardName) return false;
    const w = String(wardName).toLowerCase();
    return w.includes('labour') || w.includes('maternity') || w.includes('family welfare') || w.includes('மகப்பேறு') || w.includes('குடும்பநலம்');
  };

  const isHdUnit = (wardName) => {
    if (!wardName) return false;
    const w = String(wardName).toLowerCase();
    return w.includes('hd unit') || w.includes('dialysis');
  };

  const isBabyName = (name) => {
    if (!name) return false;
    const lowerName = name.toLowerCase();
    return lowerName.includes('b/o') || lowerName.includes('baby of');
  };

  const getDisplayWardName = (ward) => {
    if (ward === 'Dialysis Ward') {
      return 'Dialysis Patient admitted in AE Ward';
    }
    return ward;
  };

  // Fetch only active patient records and apply previous date rule
  const fetchPatients = async (dateStr) => {
    setIsLoading(true);
    setError('');
    try {
      const [resActive, resMaster] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/active/paginated?page=0&size=2000`),
        fetch(`${API_BASE_URL}/api/patients/master-admissions`).catch(() => ({ ok: false }))
      ]);

      let rawActive = [];
      if (resActive.ok) {
        const d = await resActive.json();
        rawActive = Array.isArray(d) ? d : (d.content || []);
      } else if (activePatients && activePatients.length > 0) {
        rawActive = activePatients;
      }

      const masterData = resMaster.ok ? await resMaster.json().catch(() => []) : [];
      const masterMap = {};
      if (Array.isArray(masterData)) {
        masterData.forEach(m => {
          if (m && m.patientId) masterMap[m.patientId] = m;
        });
      }

      // Check active patient filter: strictly active patient records only
      const checkActiveFn = isPatientInActiveList || isTrueActivePatient || ((p) => p && p.status !== 'Discharged');
      const verifiedList = rawActive.filter(checkActiveFn);

      const enrichedData = verifiedList.map(p => {
        const master = masterMap[p.patientId] || {};
        return {
          ...p,
          admissionDate: p.admissionDate || master.admissionDate || '',
          admissionTime: p.admissionTime || master.admissionTime || '',
          dietRequired: p.dietRequired !== undefined ? p.dietRequired : (master.dietRequired !== undefined ? master.dietRequired : true),
          selfFood: p.selfFood !== undefined ? p.selfFood : (master.selfFood !== undefined ? master.selfFood : false),
          eggRequired: p.eggRequired !== undefined ? p.eggRequired : (master.eggRequired !== undefined ? master.eggRequired : true),
          dietRemarks: p.dietRemarks || master.dietRemarks || ''
        };
      });

      // Apply calculation rule:
      // 1. Patient not discharged
      // 2. All active patients are included (matching Bed Occupancy count)
      // 3. Dialysis, SNCU, baby of, and dietStart > dateStr -> dietRequired = false, selfFood = true
      const filteredData = enrichedData.filter(p => {
        const isDischarged = p.dischargeDate || p.status === 'Discharged';
        if (isDischarged) return false;
        return true;
      }).map(p => {
        const dietStart = getDietStartDate(p);
        let dietReq = p.dietRequired;
        let selfFood = p.selfFood;
        let eggReq = p.eggRequired;
        
        if (dietStart) {
          const y = dietStart.getFullYear();
          const m = String(dietStart.getMonth() + 1).padStart(2, '0');
          const d = String(dietStart.getDate()).padStart(2, '0');
          const calcDateStr = `${y}-${m}-${d}`;
          if (calcDateStr > dateStr) {
            // Occupies bed, but diet starts in future
            dietReq = false;
            selfFood = true;
            eggReq = false;
          }
        }

        const isHd = isHdUnit(p.wardName);
        const isSncu = p.wardName === 'SNCU';
        const isBaby = isBabyName(p.patientName);
        if (isHd || isSncu || isBaby) {
          dietReq = false;
          selfFood = true;
          eggReq = false;
        }

        return {
          ...p,
          dietRequired: dietReq,
          selfFood: selfFood,
          eggRequired: eggReq
        };
      });

      // Sort by Ward Name, then Patient Name
      filteredData.sort((a, b) => {
        const wardA = (a.wardName || '').toLowerCase();
        const wardB = (b.wardName || '').toLowerCase();
        if (wardA !== wardB) return wardA.localeCompare(wardB);
        return (a.patientName || '').toLowerCase().localeCompare((b.patientName || '').toLowerCase());
      });

      setPatients(filteredData);
      setCurrentPage(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    fetchPatients(selectedDate);
  }, [selectedDate]);

  const handleUpdateDiet = async (patientId, updatedFields) => {
    setSavingId(patientId);
    try {
      const currentPatient = patients.find(p => p.patientId === patientId);
      if (!currentPatient) return;

      const merged = {
        dietRequired: currentPatient.dietRequired,
        selfFood: currentPatient.selfFood,
        eggRequired: currentPatient.eggRequired,
        dietRemarks: currentPatient.dietRemarks,
        ...updatedFields
      };

      if (updatedFields.dietRequired !== undefined) {
        merged.selfFood = !updatedFields.dietRequired;
      } else if (updatedFields.selfFood !== undefined) {
        merged.dietRequired = !updatedFields.selfFood;
      }

      if (isHdUnit(currentPatient.wardName) || currentPatient.wardName === 'SNCU' || isBabyName(currentPatient.patientName)) {
        merged.dietRequired = false;
        merged.selfFood = true;
        merged.eggRequired = false;
      }

      const isEggWard = isEggAllowed(currentPatient.wardName);
      const isBaby = isBabyName(currentPatient.patientName);
      if (!isEggWard || isBaby) {
        merged.eggRequired = false;
      }

      const response = await fetch(`${API_BASE_URL}/api/patients/${patientId}/diet`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(merged)
      });
      if (!response.ok) throw new Error('Failed to save changes');

      setPatients(prev => prev.map(p => p.patientId === patientId ? { ...p, ...merged } : p));
    } catch (err) {
      alert('Error saving change: ' + err.message);
    } finally {
      setSavingId(null);
    }
  };

  const safePatients = Array.isArray(patients) ? patients : [];
  const wardList = Array.from(new Set(safePatients.map(p => (p && p.wardName) ? String(p.wardName).trim() : 'Unassigned'))).sort();

  const wardAbstracts = wardList.map(ward => {
    const wardPatients = safePatients.filter(p => {
      const pWard = (p && p.wardName) ? String(p.wardName).trim() : 'Unassigned';
      return pWard === ward;
    });
    const totalPatients = wardPatients.length;
    const noDietWard = isHdUnit(ward) || ward === 'SNCU';
    const dietReq = noDietWard ? 0 : wardPatients.filter(p => p && p.dietRequired && !isBabyName(p.patientName)).length;
    const selfFood = noDietWard ? totalPatients : wardPatients.filter(p => p && (p.selfFood || isBabyName(p.patientName))).length;
    const eggReq = isEggAllowed(ward) ? wardPatients.filter(p => p && p.eggRequired && !isBabyName(p.patientName)).length : 0;

    return {
      ward,
      totalPatients,
      dietReq,
      selfFood,
      eggReq
    };
  });

  const grandTotal = wardAbstracts.reduce((acc, curr) => {
    return {
      totalPatients: acc.totalPatients + curr.totalPatients,
      dietReq: acc.dietReq + curr.dietReq,
      selfFood: acc.selfFood + curr.selfFood,
      eggReq: acc.eggReq + curr.eggReq
    };
  }, { totalPatients: 0, dietReq: 0, selfFood: 0, eggReq: 0 });

  // Compute exact Diet Count & Egg Count automatically from active eligible records
  const totalDietPatientsCount = grandTotal.dietReq;
  const totalEggPatientsCount = grandTotal.eggReq;

  // Calculate food items according to official formula and supplier assignments
  const calculatedItems = calculateDietSupplies(totalDietPatientsCount, totalEggPatientsCount, dietItemsList);


  const handlePrint = () => {
    setIsPrinting(true);
    document.body.classList.add('printing-diet-active');
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
      document.body.classList.remove('printing-diet-active');
    }, 150);
  };

  const handleDownloadDietPdf = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const formattedDate = selectedDate.split('-').reverse().join('-');

      // 1. Banner background
      doc.setFillColor(15, 59, 140); // #0f3b8c
      doc.rect(10, 10, 190, 22, 'F');

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.text('INPATIENTS FOOD SUPPLY CALCULATION', 105, 17, { align: 'center' });

      // Subtitle
      doc.setFontSize(8.5);
      doc.text(`Date: ${formattedDate} (As of 2:00 PM)    |    Hospital: Government Hospital, Virudhachalam`, 105, 22, { align: 'center' });

      // Top Summary Bar requested by User: TOTAL DIET and No. of EGGS (English only)
      doc.setFillColor(10, 42, 102); // #0a2a66
      doc.rect(10, 25, 190, 7, 'F');
      doc.setFontSize(9.5);
      doc.text(`TOTAL DIET: ${totalDietPatientsCount}        |        No. of EGGS: ${totalEggPatientsCount}`, 105, 29.8, { align: 'center' });

      // 2. Main Patients Table - 7 Columns matching user's requested layout
      const tableHeaders = [['S.No.', 'Ward', 'Patient Name', 'Diet Req.', 'Self Food', 'Egg', 'Remarks']];
      
      const tableBody = safePatients.map((p, idx) => {
        const pName = p.patientName || '';
        const wName = getDisplayWardName(p.wardName);
        const hd = isHdUnit(p.wardName);
        const sncu = p.wardName === 'SNCU';
        const baby = isBabyName(pName);
        const noDiet = hd || sncu || baby;
        const dietReq = noDiet ? false : !!p.dietRequired;
        const selfFood = noDiet ? true : !!p.selfFood;
        const eggReq = (isEggAllowed(p.wardName) && !baby && !noDiet) ? !!p.eggRequired : false;
        const remarks = p.dietRemarks || '';

        return [
          idx + 1,
          wName,
          pName,
          { content: '', tick: dietReq ? 'GREEN' : 'DASH' },
          { content: '', tick: selfFood ? 'RED' : 'DASH' },
          { content: '', tick: eggReq ? 'GREEN' : 'DASH' },
          remarks
        ];
      });

      const callAutoTable = (options) => {
        if (typeof autoTable === 'function') {
          autoTable(doc, options);
        } else if (typeof doc.autoTable === 'function') {
          doc.autoTable(options);
        }
      };

      callAutoTable({
        startY: 34,
        margin: { left: 10, right: 10 },
        head: tableHeaders,
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 59, 140],
          fontStyle: 'bold',
          fontSize: 8.5,
          halign: 'center',
          lineColor: [203, 213, 225],
          lineWidth: 0.2
        },
        styles: {
          fontSize: 8,
          cellPadding: 2.0,
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          valign: 'middle'
        },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 42, halign: 'left' },
          2: { cellWidth: 50, halign: 'left' },
          3: { cellWidth: 18, halign: 'center' },
          4: { cellWidth: 18, halign: 'center' },
          5: { cellWidth: 16, halign: 'center' },
          6: { cellWidth: 34, halign: 'left' }
        },
        didParseCell: function(data) {
          if (data.section === 'body' && (data.column.index === 3 || data.column.index === 4 || data.column.index === 5)) {
            data.cell.text = []; // Strictly no text allowed, only beautiful symbol
          }
        },
        didDrawCell: function(data) {
          if (data.section === 'body' && (data.column.index === 3 || data.column.index === 4 || data.column.index === 5)) {
            const rawVal = data.cell.raw;
            const tick = (rawVal && typeof rawVal === 'object') ? rawVal.tick : (rawVal === 'GREEN_TICK' ? 'GREEN' : rawVal === 'RED_TICK' ? 'RED' : '');
            const cx = data.cell.x + data.cell.width / 2;
            const cy = data.cell.y + data.cell.height / 2;
            doc.saveGraphicsState();
            if (tick === 'GREEN' || tick === 'RED') {
              if (tick === 'GREEN') {
                doc.setDrawColor(22, 163, 74); // Vibrant Green #16a34a
              } else {
                doc.setDrawColor(220, 38, 38); // Vibrant Red #dc2626
              }
              doc.setLineWidth(0.9);
              doc.setLineCap('round');
              doc.setLineJoin('round');
              // Steep, tall, elegant checkmark matching Image 2 exactly
              doc.line(cx - 1.8, cy + 0.4, cx - 0.4, cy + 2.1);
              doc.line(cx - 0.4, cy + 2.1, cx + 1.9, cy - 2.8);
            } else if (tick === 'DASH') {
              // Subtle light gray dash matching Image 2
              doc.setDrawColor(203, 213, 225);
              doc.setLineWidth(0.5);
              doc.setLineCap('round');
              doc.line(cx - 1.8, cy, cx + 1.8, cy);
            }
            doc.restoreGraphicsState();
          }
        }
      });

      // 3. Ward-wise Abstract Table
      let finalY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 200) + 8;
      if (finalY > 230) {
        doc.addPage();
        finalY = 20;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 59, 140);
      doc.text('Ward-wise Abstract', 105, finalY, { align: 'center' });

      const abstractHeaders = [['Ward', 'Total Patients', 'Diet Required', 'Self Food', 'Egg']];
      const abstractBody = wardAbstracts.map(w => [
        w.ward,
        w.totalPatients,
        w.dietReq,
        w.selfFood,
        w.eggReq
      ]);
      abstractBody.push(['Total', grandTotal.totalPatients, grandTotal.dietReq, grandTotal.selfFood, grandTotal.eggReq]);

      callAutoTable({
        startY: finalY + 4,
        margin: { left: 25, right: 25 },
        head: abstractHeaders,
        body: abstractBody,
        theme: 'grid',
        headStyles: {
          fillColor: [248, 250, 252],
          textColor: [15, 59, 140],
          fontStyle: 'bold',
          fontSize: 8.5,
          halign: 'center',
          lineColor: [203, 213, 225],
          lineWidth: 0.2
        },
        styles: {
          fontSize: 8,
          cellPadding: 1.8,
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
          valign: 'middle'
        },
        columnStyles: {
          0: { cellWidth: 60, halign: 'left' },
          1: { cellWidth: 25, halign: 'center' },
          2: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
          3: { cellWidth: 25, halign: 'center' },
          4: { cellWidth: 25, halign: 'center' }
        },
        didParseCell: function(data) {
          if (data.row.index === abstractBody.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [241, 245, 249];
          }
        }
      });

      // Signature Block
      let sigY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 240) + 15;
      if (sigY > 270) {
        doc.addPage();
        sigY = 30;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text('Signature of Nursing Superintendent\n\n___________________', 195, sigY, { align: 'right' });

      doc.save(`Hospital-Diet-${formattedDate}.pdf`);
    } catch (err) {
      alert('Error generating PDF: ' + err.message);
    }
  };

  const handlePrintContractor = (contractorId) => {
    setActiveContractorModal(contractorId);
  };

  const executePrintContractorSheet = () => {
    window.print();
  };

  const formattedSelectedDate = selectedDate.split('-').reverse().join('-');

  return (
    <div style={{ padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', width: '100%', boxSizing: 'border-box' }} className="diet-list-section">
      {/* Top Toolbar */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <label style={{ fontWeight: 'bold', fontSize: '1rem', color: '#1e293b' }}>Select Date:</label>
          <input 
            type="date" 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)} 
            style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1rem', color: '#1e293b', outline: 'none', backgroundColor: '#ffffff' }}
          />
          <button
            onClick={() => fetchPatients(selectedDate)}
            disabled={isLoading}
            className="btn btn-primary"
            style={{ padding: '0.5rem 1rem', backgroundColor: '#2563eb', color: 'white', borderRadius: '6px', border: 'none', fontWeight: 600, cursor: 'pointer' }}
          >
            {isLoading ? 'Loading...' : 'Load Diet'}
          </button>

          {/* Auto Count Badges */}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginLeft: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', padding: '0.35rem 0.75rem', borderRadius: '6px', fontSize: '0.9rem', fontWeight: 600 }}>
              Total Diet Patients: <strong>{totalDietPatientsCount}</strong>
            </span>
            <span style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '0.35rem 0.75rem', borderRadius: '6px', fontSize: '0.9rem', fontWeight: 600 }}>
              Egg Count (மகப்பேறு/குடும்பநலம்): <strong>{totalEggPatientsCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowMonthlySheetModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: '#ffffff',
                color: '#dc2626',
                border: '2px solid #dc2626',
                borderRadius: '7px',
                padding: '0.4rem 1.1rem',
                fontWeight: '800',
                fontSize: '0.95rem',
                cursor: 'pointer',
                marginLeft: '0.5rem',
                boxShadow: '0 2px 5px rgba(220, 38, 38, 0.15)',
                transition: 'all 0.2s ease'
              }}
              title="Open Monthly Diet Sheet (மாதாந்திர உணவு விவரத் தாள்)"
            >
              📅 Monthly Sheet
            </button>

            {/* Food Items supplier Button */}
            <button
              type="button"
              onClick={() => {
                setSupplierModalTab('assignment');
                setShowSupplierModal(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: '#ffffff',
                color: '#dc2626',
                border: '2px solid #dc2626',
                borderRadius: '7px',
                padding: '0.4rem 1.1rem',
                fontWeight: '800',
                fontSize: '0.95rem',
                cursor: 'pointer',
                boxShadow: '0 2px 5px rgba(220, 38, 38, 0.15)',
                transition: 'all 0.2s ease'
              }}
              title="Food Item–Supplier Assignment (உணவுப் பொருள் – சப்ளையர் ஒதுக்கீடு)"
            >
              🍲 Food Items supplier
            </button>

            {/* Contractor code Button */}
            <button
              type="button"
              onClick={() => {
                setSupplierModalTab('contractors');
                setShowSupplierModal(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: '#ffffff',
                color: '#dc2626',
                border: '2px solid #dc2626',
                borderRadius: '7px',
                padding: '0.4rem 1.1rem',
                fontWeight: '800',
                fontSize: '0.95rem',
                cursor: 'pointer',
                boxShadow: '0 2px 5px rgba(220, 38, 38, 0.15)',
                transition: 'all 0.2s ease'
              }}
              title="Contractor code Table (1=Typing, 2=Typing, 3=Typing, 4=Typing, 5=Typing)"
            >
              🏷️ Contractor code
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button 
            onClick={handleDownloadDietPdf}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', backgroundColor: '#2563eb', color: 'white', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}
            title="Download Diet Report PDF (A4 Portrait, 7 Columns, Bold Checkmarks)"
          >
            📥 Download PDF Report
          </button>
          <button 
            onClick={handleSendEmail}
            disabled={isSendingEmail || isLoading}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', backgroundColor: '#059669', color: 'white', borderRadius: '6px', border: 'none', cursor: (isSendingEmail || isLoading) ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '0.9rem', opacity: (isSendingEmail || isLoading) ? 0.7 : 1 }}
          >
            ✉️ {isSendingEmail ? 'Sending Email...' : 'Send Email Report'}
          </button>
          <button 
            onClick={handlePrint}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', backgroundColor: '#475569', color: 'white', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}
          >
            🖨️ Print Patient List
          </button>
        </div>
      </div>

      {/* Dynamic Contractor A4 Print Buttons (Contractor 1 to 5 + All) */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem', padding: '0.75rem', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        {contractorsList.map((c) => {
          const btnColors = [
            '#3b82f6', // Code 1
            '#0284c7', // Code 2
            '#6366f1', // Code 3
            '#7c3aed', // Code 4
            '#c026d3'  // Code 5
          ];
          const color = btnColors[(c.code - 1) % btnColors.length] || '#3b82f6';
          const assignedCount = calculatedItems.filter(item => item.contractorId === c.code).length;
          const displayLabel = c.name ? (c.name.length > 20 ? `${c.name.slice(0, 18)}...` : c.name) : `Contractor ${c.code}`;

          return (
            <button
              key={c.code}
              onClick={() => handlePrintContractor(c.code)}
              style={{
                padding: '0.65rem 0.85rem',
                backgroundColor: color,
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                transition: 'all 0.2s ease',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}
              title={`Print Contractor ${c.code} (${c.name || ''}) – ${assignedCount} assigned items`}
            >
              📄 Contractor {c.code} – A4 ({assignedCount})
            </button>
          );
        })}
        <button
          onClick={() => handlePrintContractor('ALL')}
          style={{ padding: '0.65rem 1rem', backgroundColor: '#0f172a', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s ease' }}
          title="Print All Items Combined Daily Diet Requirement"
        >
          📑 All Contractors – A4
        </button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', fontSize: '1.2rem', color: '#64748b' }}>Loading diet list...</div>
      ) : error ? (
        <div style={{ color: '#ef4444', backgroundColor: '#fee2e2', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontWeight: '500' }}>{error}</div>
      ) : (
        <div className="printable-diet-area">
          <div style={{ backgroundColor: '#0f3b8c', color: 'white', padding: '1.25rem', borderRadius: '8px 8px 0 0', textAlign: 'center', border: '1.5px solid #0f3b8c' }}>
            <h2 style={{ color: '#ffffff', fontSize: '1.5rem', margin: '0 0 0.5rem 0', fontWeight: 'bold', letterSpacing: '0.5px' }}>
              INPATIENTS FOOD SUPPLY CALCULATION
            </h2>
            <div style={{ color: '#ffffff', display: 'flex', justifyContent: 'center', gap: '2rem', fontSize: '1rem', fontWeight: '500', opacity: 0.95, flexWrap: 'wrap' }}>
              <span>Date: {formattedSelectedDate} (As of 2:00 PM)</span>
              <span>Hospital: Government Hospital, Virudhachalam</span>
            </div>
            {/* Top Summary Banner: TOTAL DIET and No. of EGGS (English only) */}
            <div style={{ marginTop: '0.75rem', padding: '0.5rem', backgroundColor: '#0a2a66', borderRadius: '6px', fontWeight: 'bold', fontSize: '1.05rem', letterSpacing: '0.5px', color: '#ffffff' }}>
              TOTAL DIET: {totalDietPatientsCount} &nbsp;&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;&nbsp; No. of EGGS: {totalEggPatientsCount}
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1.5px solid #0f3b8c', borderTop: 'none', borderBottom: 'none', backgroundColor: 'white' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '1rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f3b8c' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Sl.No</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>IP No.</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Patient Name</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Age / Sex</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Ward Name</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Adm Date</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Time</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Diet Date</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Diet Req</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Self Food</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Egg</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {safePatients.length === 0 ? (
                  <tr>
                    <td colSpan="12" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No active inpatients found for this date.</td>
                  </tr>
                ) : (
                  (isPrinting ? safePatients : safePatients.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage)).map((patient, pageIndex) => {
                    if (!patient) return null;
                    const index = isPrinting ? pageIndex : (currentPage - 1) * rowsPerPage + pageIndex;
                    const eggAllowed = isEggAllowed(patient.wardName);
                    const hd = isHdUnit(patient.wardName);
                    const isSncu = patient.wardName === 'SNCU';
                    const isBaby = isBabyName(patient.patientName);
                    const noDietAllowed = hd || isSncu || isBaby;
                    const currentDiet = noDietAllowed ? false : patient.dietRequired;
                    const currentSelf = noDietAllowed ? true : patient.selfFood;
                    const currentEgg = (eggAllowed && !isBaby && !noDietAllowed) ? patient.eggRequired : false;

                    const dietStartObj = getDietStartDate(patient);
                    const y = dietStartObj ? dietStartObj.getFullYear() : '';
                    const m = dietStartObj ? String(dietStartObj.getMonth() + 1).padStart(2, '0') : '';
                    const d = dietStartObj ? String(dietStartObj.getDate()).padStart(2, '0') : '';
                    const calcDate = dietStartObj ? `${y}-${m}-${d}` : '';

                    return (
                      <tr key={patient.patientId} style={{ borderBottom: '1px solid #cbd5e1' }}>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center' }}>{index + 1}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', fontWeight: '500' }}>{patient.patientId}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', fontWeight: '500' }}>{patient.patientName}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center' }}>{patient.age} / {patient.gender ? String(patient.gender).charAt(0).toUpperCase() : ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', fontWeight: '500' }}>{getDisplayWardName(patient.wardName)}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center', fontSize: '0.9rem' }}>{patient.admissionDate || 'N/A'}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center', fontSize: '0.9rem' }}>{patient.admissionTime ? formatTime12Hour(patient.admissionTime) : ''}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center', fontSize: '0.9rem', fontWeight: 'bold' }}>{calcDate}</td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          {isPrinting ? (
                            currentDiet ? <span style={{ fontSize: '1.4rem', fontWeight: '900', color: '#16a34a' }}>✔</span> : null
                          ) : (
                            <button
                              type="button"
                              disabled={noDietAllowed || savingId === patient.patientId}
                              onClick={() => handleUpdateDiet(patient.patientId, { dietRequired: !currentDiet })}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: noDietAllowed ? 'not-allowed' : 'pointer',
                                fontSize: '1.4rem',
                                fontWeight: '900',
                                color: currentDiet ? '#16a34a' : '#cbd5e1',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                lineHeight: 1
                              }}
                              title={currentDiet ? "Diet Required (Click to toggle)" : "Click to mark Diet Required"}
                            >
                              {currentDiet ? '✔' : '—'}
                            </button>
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          {isPrinting ? (
                            currentSelf ? <span style={{ fontSize: '1.4rem', fontWeight: '900', color: '#dc2626' }}>✔</span> : null
                          ) : (
                            <button
                              type="button"
                              disabled={noDietAllowed || savingId === patient.patientId}
                              onClick={() => handleUpdateDiet(patient.patientId, { selfFood: !currentSelf })}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: noDietAllowed ? 'not-allowed' : 'pointer',
                                fontSize: '1.4rem',
                                fontWeight: '900',
                                color: currentSelf ? '#dc2626' : '#cbd5e1',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                lineHeight: 1
                              }}
                              title={currentSelf ? "Self Food (Click to toggle)" : "Click to mark Self Food"}
                            >
                              {currentSelf ? '✔' : '—'}
                            </button>
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          {isPrinting ? (
                            currentEgg ? <span style={{ fontSize: '1.4rem', fontWeight: '900', color: '#16a34a' }}>✔</span> : null
                          ) : (
                            <button
                              type="button"
                              disabled={!eggAllowed || isBaby || noDietAllowed || savingId === patient.patientId}
                              onClick={() => handleUpdateDiet(patient.patientId, { eggRequired: !currentEgg })}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: (!eggAllowed || isBaby || noDietAllowed) ? 'not-allowed' : 'pointer',
                                fontSize: '1.4rem',
                                fontWeight: '900',
                                color: currentEgg ? '#16a34a' : '#cbd5e1',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                lineHeight: 1
                              }}
                              title={currentEgg ? "Egg Required (Click to toggle)" : "Click to mark Egg Required"}
                            >
                              {currentEgg ? '✔' : '—'}
                            </button>
                          )}
                        </td>
                        <td style={{ border: '1px solid #cbd5e1', padding: '0.4rem 0.75rem' }}>
                          <input 
                            type="text" 
                            defaultValue={patient.dietRemarks || ''} 
                            onBlur={(e) => {
                              if (e.target.value !== (patient.dietRemarks || '')) {
                                handleUpdateDiet(patient.patientId, { dietRemarks: e.target.value });
                              }
                            }}
                            placeholder="Remarks..."
                            disabled={savingId === patient.patientId}
                            style={{ width: '100%', padding: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.9rem' }}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!isPrinting && safePatients.length > rowsPerPage && (
            <div className="no-print" style={{ display: 'flex', justifyContent: 'center', gap: '1rem', padding: '1rem', border: '1.5px solid #0f3b8c', borderTop: 'none', backgroundColor: '#f8fafc', alignItems: 'center' }}>
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="btn btn-secondary"
                style={{ padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
              >
                Previous
              </button>
              <span style={{ fontWeight: '500', color: '#1e293b' }}>
                Page {currentPage} of {Math.ceil(safePatients.length / rowsPerPage)}
              </span>
              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(safePatients.length / rowsPerPage)))}
                disabled={currentPage >= Math.ceil(safePatients.length / rowsPerPage)}
                className="btn btn-secondary"
                style={{ padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: currentPage >= Math.ceil(safePatients.length / rowsPerPage) ? 'not-allowed' : 'pointer' }}
              >
                Next
              </button>
            </div>
          )}

          {/* Ward-wise Abstract */}
          <div style={{ marginTop: '2rem', border: '1.5px solid #0f3b8c', borderRadius: '8px', overflow: 'hidden', backgroundColor: 'white' }}>
            <div style={{ backgroundColor: '#0f3b8c', color: 'white', padding: '0.75rem', textAlign: 'center', fontWeight: 'bold', fontSize: '1.1rem' }}>
              Ward-wise Abstract
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #0f3b8c' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'left', color: '#0f3b8c', fontWeight: 'bold' }}>Ward</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Total Patients</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Diet Required</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Self Food</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', color: '#0f3b8c', fontWeight: 'bold' }}>Egg</th>
                </tr>
              </thead>
              <tbody>
                {wardAbstracts.map((w, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #cbd5e1' }}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', fontWeight: '500' }}>{getDisplayWardName(w.ward)}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>{w.totalPatients}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center', fontWeight: 'bold' }}>{w.dietReq}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>{w.selfFood}</td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '0.6rem', textAlign: 'center' }}>{w.eggReq}</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: '#f8fafc', fontWeight: 'bold', borderTop: '2px solid #0f3b8c' }}>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.75rem', color: '#0f3b8c' }}>Total</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c' }}>{grandTotal.totalPatients}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c' }}>{grandTotal.dietReq}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c' }}>{grandTotal.selfFood}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '0.75rem', textAlign: 'center', color: '#0f3b8c' }}>{grandTotal.eggReq}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Contractor A4 Print Modal */}
      {activeContractorModal && (() => {
        const currentContractorObj = contractorsList.find(c => c.code === activeContractorModal);
        const contractorTitle = activeContractorModal === 'ALL'
          ? 'All Contractors Combined – A4 Daily Diet Requirement'
          : `${currentContractorObj?.name ? currentContractorObj.name : `Contractor ${activeContractorModal}`} – A4 Diet Requirement Sheet`;
        const contractorNoDisplay = activeContractorModal === 'ALL'
          ? 'All Contractors'
          : `${activeContractorModal} (${currentContractorObj?.name || `Contractor ${activeContractorModal}`})`;

        return (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', maxWidth: '950px', width: '100%', maxHeight: '92vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
              
              {/* Modal Header */}
              <div className="no-print" style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: '12px 12px 0 0' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', fontWeight: 'bold' }}>
                    {contractorTitle}
                  </h3>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                    Date: {formattedSelectedDate} | Total Diet: {totalDietPatientsCount} | Egg Count: {totalEggPatientsCount}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button 
                    onClick={executePrintContractorSheet}
                    className="btn btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#2563eb', padding: '0.5rem 1.25rem', fontWeight: 'bold', fontSize: '0.95rem' }}
                  >
                    🖨️ Print A4 Sheet
                  </button>
                  <button 
                    onClick={() => setActiveContractorModal(null)}
                    className="btn btn-outline"
                    style={{ padding: '0.5rem 1rem', fontWeight: 600 }}
                  >
                    ✕ Close
                  </button>
                </div>
              </div>

              {/* Printable A4 Sheet Area */}
              <div className="printable-contractor-sheet" style={{ padding: '2rem 2.5rem', overflowY: 'auto', flexGrow: 1, backgroundColor: '#ffffff' }}>
                <div style={{ textAlign: 'center', marginBottom: '1.5rem', borderBottom: '2px solid #0f172a', paddingBottom: '1rem' }}>
                  <h2 style={{ margin: '0 0 0.25rem 0', fontSize: '1.4rem', fontWeight: '800', letterSpacing: '0.5px', color: '#0f172a' }}>
                    GOVERNMENT HOSPITAL, VIRUDHACHALAM
                  </h2>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1.05rem', fontWeight: '600', color: '#334155' }}>
                    CUDDALORE DISTRICT
                  </h4>
                  <h3 style={{ margin: '0.5rem 0 0.25rem 0', fontSize: '1.2rem', fontWeight: '700', textDecoration: 'underline', color: '#1e3a8a' }}>
                    DAILY DIET REQUIREMENT
                  </h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', fontSize: '1rem', fontWeight: '600', color: '#1e293b', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>Date: <strong>{formattedSelectedDate}</strong></span>
                    <span>Total Diet Patients: <strong>{totalDietPatientsCount}</strong></span>
                    <span>Total Egg Count: <strong>{totalEggPatientsCount}</strong></span>
                    <span>Contractor No.: <strong>{contractorNoDisplay}</strong></span>
                  </div>
                </div>

                {/* Items Table with Exact Wastage Calculation */}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.95rem', marginBottom: '2.5rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #0f172a' }}>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.5rem', textAlign: 'center', width: '50px' }}>Sl.No</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'left' }}>உணவுப்பொருள் (Food Item)</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'center' }}>ஒருவருக்கான அளவு (Per Person)</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'center' }}>Diet Count</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'right' }}>தேவையான அளவு (Required)</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'center' }}>கழிவு (Wastage)</th>
                      <th style={{ border: '1px solid #64748b', padding: '0.6rem 0.75rem', textAlign: 'right', fontWeight: 'bold' }}>வழங்க வேண்டிய அளவு (To be Supplied)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calculatedItems
                      .filter(item => activeContractorModal === 'ALL' ? true : item.contractorId === activeContractorModal)
                      .map((row, idx) => (
                        <tr key={row.itemId || idx} style={{ borderBottom: '1px solid #94a3b8' }}>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.5rem', textAlign: 'center', fontWeight: '500' }}>{idx + 1}</td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', fontWeight: '600' }}>
                            {row.itemName} <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 'normal' }}>({row.itemNameEn})</span>
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', textAlign: 'center' }}>
                            {(row.unit === 'Nos' || row.unit === 'No') ? `${row.perPersonQty} No` : `${row.perPersonQty} ${row.unit}`}
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', textAlign: 'center', fontWeight: '600' }}>
                            {row.count}
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: '500' }}>
                            {row.requiredFormatted} {row.unit}
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', textAlign: 'center', color: row.wastageFraction !== '—' ? '#b45309' : '#64748b', fontWeight: row.wastageFraction !== '—' ? 'bold' : 'normal' }}>
                            {row.wastageFraction !== '—' ? `${row.wastageFraction} (${row.wastageFormatted} ${row.unit})` : '—'}
                          </td>
                          <td style={{ border: '1px solid #94a3b8', padding: '0.55rem 0.75rem', textAlign: 'right', fontWeight: 'bold', fontSize: '1rem', color: '#0f172a', backgroundColor: '#fafafa' }}>
                            {row.supplyFormatted} {row.unit}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>

                {/* Official 4-Signature Block as Specified */}
                <div style={{ marginTop: '4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: '0.95rem', fontWeight: 'bold', color: '#0f172a', pageBreakInside: 'avoid' }}>
                  <div style={{ textAlign: 'center', width: '22%' }}>
                    <div style={{ borderBottom: '1.5px dotted #000', marginBottom: '0.5rem', height: '30px' }}></div>
                    <span>Prepared By</span>
                  </div>
                  <div style={{ textAlign: 'center', width: '22%' }}>
                    <div style={{ borderBottom: '1.5px dotted #000', marginBottom: '0.5rem', height: '30px' }}></div>
                    <span>Checked By</span>
                  </div>
                  <div style={{ textAlign: 'center', width: '22%' }}>
                    <div style={{ borderBottom: '1.5px dotted #000', marginBottom: '0.5rem', height: '30px' }}></div>
                    <span>Hospital Seal</span>
                  </div>
                  <div style={{ textAlign: 'center', width: '25%' }}>
                    <div style={{ borderBottom: '1.5px dotted #000', marginBottom: '0.5rem', height: '30px' }}></div>
                    <span>{activeContractorModal === 'ALL' ? 'Contractor Signature' : `${currentContractorObj?.name || 'Contractor'} Signature`}</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* FOOD ITEM – SUPPLIER ASSIGNMENT & CONTRACTOR CODE MODAL */}
      <FoodItemSupplierModal
        isOpen={showSupplierModal}
        onClose={() => setShowSupplierModal(false)}
        initialTab={supplierModalTab}
        onAssignmentsUpdated={(newItems, newContractors) => {
          setDietItemsList(newItems);
          setContractorsList(newContractors);
        }}
        onOpenContractorSheet={(contractorCode) => {
          setShowSupplierModal(false);
          setActiveContractorModal(contractorCode);
        }}
      />

      {/* MONTHLY DIET SHEET MODAL */}
      <MonthlyDietSheetModal
        isOpen={showMonthlySheetModal}
        onClose={() => setShowMonthlySheetModal(false)}
        activePatients={activePatients}
        currentSelectedDate={selectedDate}
      />

      {/* Scoped Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .printable-contractor-sheet, 
          .printable-contractor-sheet * {
            visibility: visible !important;
          }
          .printable-contractor-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 15mm !important;
            background-color: white !important;
            z-index: 999999 !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
        }
      `}</style>
    </div>
  );
};


export default AdminDashboard;
