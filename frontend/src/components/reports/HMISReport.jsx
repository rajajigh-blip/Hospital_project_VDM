import React, { useState, useEffect, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { 
  Calendar, 
  Mail, 
  Send, 
  Download, 
  FileSpreadsheet, 
  Printer, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  ArrowUpRight, 
  LogOut, 
  X,
  FileText,
  Building2,
  Check
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.ghvdm.org';
const DEFAULT_EMAIL = 'viruthachalamgh@gmail.com';

export default function HMISReport() {
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [targetEmail, setTargetEmail] = useState(DEFAULT_EMAIL);
  
  const [admissions, setAdmissions] = useState([]);
  const [discharges, setDischarges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Email status states
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSuccessMsg, setEmailSuccessMsg] = useState('');
  const [emailErrorMsg, setEmailErrorMsg] = useState('');

  // Drilldown Modal
  const [modalTitle, setModalTitle] = useState('');
  const [modalPatients, setModalPatients] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchMonthData();
  }, [selectedMonth]);

  const parseAge = (ageVal) => {
    if (ageVal === null || ageVal === undefined) return 0;
    const str = String(ageVal).toLowerCase().trim();
    if (str.includes('m') || str.includes('d')) return 0; // infant in months or days
    const num = parseInt(str, 10);
    return isNaN(num) ? 0 : num;
  };

  const isMale = (genderVal) => {
    if (!genderVal) return false;
    const g = String(genderVal).trim().toUpperCase();
    return g === 'M' || g === 'MALE' || g.startsWith('M');
  };

  const isFemale = (genderVal) => {
    if (!genderVal) return false;
    const g = String(genderVal).trim().toUpperCase();
    return g === 'F' || g === 'FEMALE' || g.startsWith('F');
  };

  const isReferredOut = (dischargeType) => {
    if (!dischargeType) return false;
    const dt = String(dischargeType).toLowerCase();
    return dt.includes('refer') || dt.includes('higher centre') || dt.includes('transferred');
  };

  const isDeath = (dischargeType) => {
    if (!dischargeType) return false;
    const dt = String(dischargeType).toLowerCase();
    return dt.includes('death') || dt.includes('expired') || dt.includes('dod');
  };

  const fetchMonthData = async () => {
    setLoading(true);
    setError(null);
    setEmailSuccessMsg('');
    setEmailErrorMsg('');

    try {
      const [yearStr, monthStr] = selectedMonth.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const lastDay = new Date(year, month, 0).getDate();
      const pad = (n) => String(n).padStart(2, '0');

      const startStr = `${year}-${pad(month)}-01`;
      const endStr = `${year}-${pad(month)}-${pad(lastDay)}`;

      const [admRes, disRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/patients/master-admissions/by-date-range?startDate=${startStr}&endDate=${endStr}`),
        fetch(`${API_BASE_URL}/api/patients/discharge-entries/by-date-range?startDate=${startStr}&endDate=${endStr}`)
      ]);

      if (!admRes.ok) throw new Error('Failed to fetch admissions for selected month');
      if (!disRes.ok) throw new Error('Failed to fetch discharges for selected month');

      const admData = await admRes.json();
      const disData = await disRes.json();

      setAdmissions(Array.isArray(admData) ? admData : []);
      setDischarges(Array.isArray(disData) ? disData : []);
    } catch (err) {
      console.error('Error fetching HMIS data:', err);
      setError(err.message || 'Error loading HMIS data');
    } finally {
      setLoading(false);
    }
  };

  // Compute HMIS counts and patient lists
  const hmisMetrics = useMemo(() => {
    // 14.3.1 IPD Admissions
    const admMaleChild = [];
    const admMaleAdult = [];
    const admFemaleChild = [];
    const admFemaleAdult = [];
    const admGeriatric = [];

    admissions.forEach(p => {
      const age = parseAge(p.age);
      const male = isMale(p.gender);
      const female = isFemale(p.gender);

      if (age >= 60) {
        admGeriatric.push(p);
      } else if (male) {
        if (age < 18) admMaleChild.push(p);
        else admMaleAdult.push(p);
      } else if (female) {
        if (age < 18) admFemaleChild.push(p);
        else admFemaleAdult.push(p);
      } else {
        // Fallback for unclassified gender
        if (age < 18) admMaleChild.push(p);
        else admMaleAdult.push(p);
      }
    });

    const totalAdm = admMaleChild.length + admMaleAdult.length + admFemaleChild.length + admFemaleAdult.length + admGeriatric.length;

    // 14.3.2 IPD Discharges
    const disMaleChild = [];
    const disMaleAdult = [];
    const disFemaleChild = [];
    const disFemaleAdult = [];
    const disGeriatric = [];

    // 14.3.3 IPD Referred Out
    const refMaleChild = [];
    const refMaleAdult = [];
    const refFemaleChild = [];
    const refFemaleAdult = [];
    const refGeriatric = [];

    // 14.3.4 IPD Deaths
    const deathMaleChild = [];
    const deathMaleAdult = [];
    const deathFemaleChild = [];
    const deathFemaleAdult = [];
    const deathGeriatric = [];

    discharges.forEach(p => {
      const age = parseAge(p.age);
      const male = isMale(p.gender);
      const female = isFemale(p.gender);
      const referred = isReferredOut(p.dischargeType);
      const death = isDeath(p.dischargeType);

      // Discharges
      if (age >= 60) {
        disGeriatric.push(p);
      } else if (male) {
        if (age < 18) disMaleChild.push(p);
        else disMaleAdult.push(p);
      } else if (female) {
        if (age < 18) disFemaleChild.push(p);
        else disFemaleAdult.push(p);
      } else {
        if (age < 18) disMaleChild.push(p);
        else disMaleAdult.push(p);
      }

      // Referred
      if (referred) {
        if (age >= 60) {
          refGeriatric.push(p);
        } else if (male) {
          if (age < 18) refMaleChild.push(p);
          else refMaleAdult.push(p);
        } else if (female) {
          if (age < 18) refFemaleChild.push(p);
          else refFemaleAdult.push(p);
        } else {
          if (age < 18) refMaleChild.push(p);
          else refMaleAdult.push(p);
        }
      }

      // Deaths
      if (death) {
        if (age >= 60) {
          deathGeriatric.push(p);
        } else if (male) {
          if (age < 18) deathMaleChild.push(p);
          else deathMaleAdult.push(p);
        } else if (female) {
          if (age < 18) deathFemaleChild.push(p);
          else deathFemaleAdult.push(p);
        } else {
          if (age < 18) deathMaleChild.push(p);
          else deathMaleAdult.push(p);
        }
      }
    });

    const totalDis = disMaleChild.length + disMaleAdult.length + disFemaleChild.length + disFemaleAdult.length + disGeriatric.length;
    const totalRef = refMaleChild.length + refMaleAdult.length + refFemaleChild.length + refFemaleAdult.length + refGeriatric.length;
    const totalDeaths = deathMaleChild.length + deathMaleAdult.length + deathFemaleChild.length + deathFemaleAdult.length + deathGeriatric.length;

    return {
      admissions: {
        maleChild: admMaleChild,
        maleAdult: admMaleAdult,
        femaleChild: admFemaleChild,
        femaleAdult: admFemaleAdult,
        geriatric: admGeriatric,
        total: totalAdm
      },
      discharges: {
        maleChild: disMaleChild,
        maleAdult: disMaleAdult,
        femaleChild: disFemaleChild,
        femaleAdult: disFemaleAdult,
        geriatric: disGeriatric,
        total: totalDis
      },
      referred: {
        maleChild: refMaleChild,
        maleAdult: refMaleAdult,
        femaleChild: refFemaleChild,
        femaleAdult: refFemaleAdult,
        geriatric: refGeriatric,
        total: totalRef
      },
      deaths: {
        maleChild: deathMaleChild,
        maleAdult: deathMaleAdult,
        femaleChild: deathFemaleChild,
        femaleAdult: deathFemaleAdult,
        geriatric: deathGeriatric,
        total: totalDeaths
      }
    };
  }, [admissions, discharges]);

  const openDrilldown = (title, list) => {
    setModalTitle(title);
    setModalPatients(list || []);
    setIsModalOpen(true);
  };

  const getMonthDisplay = (monthStr) => {
    if (!monthStr) return '';
    const [y, m] = monthStr.split('-');
    const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  };

  // Generate HTML Email Content
  const generateEmailHtml = () => {
    const monthName = getMonthDisplay(selectedMonth);
    const m = hmisMetrics;
    const generatedOn = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    return `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; color: #1e293b;">
        <div style="background-color: #b91c1c; color: #ffffff; padding: 18px 24px; text-align: center;">
          <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.5px;">GOVERNMENT HOSPITAL VRIDHACHALAM</h2>
          <p style="margin: 4px 0 0; font-size: 14px; opacity: 0.95;">HMIS Monthly IPD Report — ${monthName}</p>
        </div>
        
        <div style="background-color: #f8fafc; padding: 14px 24px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #475569; display: flex; justify-content: space-between;">
          <span><strong>Reporting Period:</strong> ${monthName}</span>
          <span><strong>Generated On:</strong> ${generatedOn} IST</span>
        </div>

        <div style="padding: 20px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; border: 1px solid #cbd5e1;">
            <thead>
              <tr style="background-color: #f1f5f9; text-align: left;">
                <th style="padding: 10px 14px; border: 1px solid #cbd5e1; width: 15%;">Code</th>
                <th style="padding: 10px 14px; border: 1px solid #cbd5e1;">Indicator Description</th>
                <th style="padding: 10px 14px; border: 1px solid #cbd5e1; text-align: right; width: 20%;">Total Count</th>
              </tr>
            </thead>
            <tbody>
              <!-- AYUSH -->
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; font-weight: bold;">14.2.2.a</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1;">Out of above, number of specialist AYUSH OPD services provided - New</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">0</td>
              </tr>

              <!-- Inpatient Details Section Header -->
              <tr style="background-color: #e2e8f0; font-weight: bold;">
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">14.3.</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;" colspan="2">Inpatient details</td>
              </tr>

              <!-- 14.3.1 IPD Admission -->
              <tr style="background-color: #edf2f7; font-weight: bold; color: #0f172a;">
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">14.3.1.</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">IPD Admission</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1; text-align: right; color: #16a34a; font-weight: 800;">${m.admissions.total}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.1.a</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Admission Male- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.admissions.maleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.1.b</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Admission Male- Adults &lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.admissions.maleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.1.c</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Admission Female- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.admissions.femaleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.1.d</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Admission Female- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.admissions.femaleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.1.e</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Admission Geriatric-&gt;=60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.admissions.geriatric.length}</td>
              </tr>

              <!-- 14.3.2 IPD Discharge -->
              <tr style="background-color: #edf2f7; font-weight: bold; color: #0f172a;">
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">14.3.2.</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">IPD Discharge</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1; text-align: right; color: #2563eb; font-weight: 800;">${m.discharges.total}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.2.a</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Discharge Male- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.discharges.maleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.2.b</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Discharge Male- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.discharges.maleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.2.c</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Discharge Female- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.discharges.femaleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.2.d</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Discharge Female- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.discharges.femaleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.2.e</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Discharge Geriatric-&gt;=60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.discharges.geriatric.length}</td>
              </tr>

              <!-- 14.3.3 IPD Referred Out -->
              <tr style="background-color: #edf2f7; font-weight: bold; color: #0f172a;">
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">14.3.3.</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">IPD Referred Out</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1; text-align: right; color: #d97706; font-weight: 800;">${m.referred.total}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.3.a</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Referred Male- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.referred.maleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.3.b</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Referred Male- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.referred.maleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.3.c</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Referred Female- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.referred.femaleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.3.d</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Referred Female- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.referred.femaleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.3.e</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Referred Geriatric-&gt;=60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.referred.geriatric.length}</td>
              </tr>

              <!-- 14.3.4 IPD Deaths -->
              <tr style="background-color: #edf2f7; font-weight: bold; color: #0f172a;">
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">14.3.4.</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1;">IPD Deaths</td>
                <td style="padding: 9px 14px; border: 1px solid #cbd5e1; text-align: right; color: #dc2626; font-weight: 800;">${m.deaths.total}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.4.a</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Deaths Male- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.deaths.maleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.4.b</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Deaths Male- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.deaths.maleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.4.c</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Deaths Female- Children&lt;18yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.deaths.femaleChild.length}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.4.d</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Deaths Female- Adults&lt;60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.deaths.femaleAdult.length}</td>
              </tr>
              <tr style="background-color: #ffffff;">
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">14.3.4.e</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; padding-left: 24px;">IPD Deaths Geriatric-&gt;=60yrs</td>
                <td style="padding: 8px 14px; border: 1px solid #cbd5e1; text-align: right; font-weight: bold;">${m.deaths.geriatric.length}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="background-color: #f1f5f9; padding: 12px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
          Government Hospital Vridhachalam • Electronic Inpatient Medical Records (EHR) • HMIS Automated Dispatch
        </div>
      </div>
    `;
  };

  // Generate jsPDF instance
  const buildPdfDoc = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const monthName = getMonthDisplay(selectedMonth);
    const m = hmisMetrics;

    // Header
    doc.setFillColor(185, 28, 28); // #b91c1c HMIS Red
    doc.rect(0, 0, 210, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('GOVERNMENT HOSPITAL VRIDHACHALAM', 105, 10, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`HMIS Monthly Inpatient (IPD) Report — ${monthName}`, 105, 17, { align: 'center' });

    // Subheader details
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(9);
    doc.text(`Facility: GH Vridhachalam (Cuddalore Dist)`, 14, 29);
    doc.text(`Reporting Month: ${monthName}`, 105, 29, { align: 'center' });
    doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 196, 29, { align: 'right' });

    const rows = [
      ['14.2.2.a', 'Out of above, number of specialist AYUSH OPD services provided - New', '0'],
      ['14.3.', 'Inpatient details', ''],
      ['14.3.1.', 'IPD Admission', String(m.admissions.total)],
      ['14.3.1.a', '  IPD Admission Male- Children<18yrs', String(m.admissions.maleChild.length)],
      ['14.3.1.b', '  IPD Admission Male- Adults <60yrs', String(m.admissions.maleAdult.length)],
      ['14.3.1.c', '  IPD Admission Female- Children<18yrs', String(m.admissions.femaleChild.length)],
      ['14.3.1.d', '  IPD Admission Female- Adults<60yrs', String(m.admissions.femaleAdult.length)],
      ['14.3.1.e', '  IPD Admission Geriatric->=60yrs', String(m.admissions.geriatric.length)],
      ['14.3.2.', 'IPD Discharge', String(m.discharges.total)],
      ['14.3.2.a', '  IPD Discharge Male- Children<18yrs', String(m.discharges.maleChild.length)],
      ['14.3.2.b', '  IPD Discharge Male- Adults<60yrs', String(m.discharges.maleAdult.length)],
      ['14.3.2.c', '  IPD Discharge Female- Children<18yrs', String(m.discharges.femaleChild.length)],
      ['14.3.2.d', '  IPD Discharge Female- Adults<60yrs', String(m.discharges.femaleAdult.length)],
      ['14.3.2.e', '  IPD Discharge Geriatric->=60yrs', String(m.discharges.geriatric.length)],
      ['14.3.3.', 'IPD Referred Out', String(m.referred.total)],
      ['14.3.3.a', '  IPD Referred Male- Children<18yrs', String(m.referred.maleChild.length)],
      ['14.3.3.b', '  IPD Referred Male- Adults<60yrs', String(m.referred.maleAdult.length)],
      ['14.3.3.c', '  IPD Referred Female- Children<18yrs', String(m.referred.femaleChild.length)],
      ['14.3.3.d', '  IPD Referred Female- Adults<60yrs', String(m.referred.femaleAdult.length)],
      ['14.3.3.e', '  IPD Referred Geriatric->=60yrs', String(m.referred.geriatric.length)],
      ['14.3.4.', 'IPD Deaths', String(m.deaths.total)],
      ['14.3.4.a', '  IPD Deaths Male- Children<18yrs', String(m.deaths.maleChild.length)],
      ['14.3.4.b', '  IPD Deaths Male- Adults<60yrs', String(m.deaths.maleAdult.length)],
      ['14.3.4.c', '  IPD Deaths Female- Children<18yrs', String(m.deaths.femaleChild.length)],
      ['14.3.4.d', '  IPD Deaths Female- Adults<60yrs', String(m.deaths.femaleAdult.length)],
      ['14.3.4.e', '  IPD Deaths Geriatric->=60yrs', String(m.deaths.geriatric.length)]
    ];

    autoTable(doc, {
      startY: 33,
      head: [['Code', 'Indicator Description', 'Monthly Value']],
      body: rows,
      theme: 'grid',
      headStyles: {
        fillColor: [226, 232, 240],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9
      },
      columnStyles: {
        0: { cellWidth: 26, fontStyle: 'bold' },
        1: { cellWidth: 128 },
        2: { cellWidth: 32, halign: 'right', fontStyle: 'bold' }
      },
      styles: {
        fontSize: 8.5,
        cellPadding: 2.2,
        lineColor: [203, 213, 225],
        lineWidth: 0.2
      },
      didParseCell: (data) => {
        const rawCode = data.row.raw[0];
        if (rawCode === '14.3.' || rawCode === '14.3.1.' || rawCode === '14.3.2.' || rawCode === '14.3.3.' || rawCode === '14.3.4.') {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      }
    });

    return doc;
  };

  // Export PDF
  const handleDownloadPdf = () => {
    try {
      const doc = buildPdfDoc();
      doc.save(`HMIS-IPD-Report-${selectedMonth}.pdf`);
    } catch (err) {
      alert('Error generating PDF: ' + err.message);
    }
  };

  // Export Excel
  const handleDownloadExcel = () => {
    try {
      const m = hmisMetrics;
      const monthName = getMonthDisplay(selectedMonth);

      const excelData = [
        ['GOVERNMENT HOSPITAL VRIDHACHALAM'],
        [`HMIS Monthly IPD Report - ${monthName}`],
        [`Exported On: ${new Date().toLocaleString()}`],
        [],
        ['Code', 'Indicator Description', 'Monthly Count'],
        ['14.2.2.a', 'Out of above, number of specialist AYUSH OPD services provided - New', 0],
        ['14.3.', 'Inpatient details', ''],
        ['14.3.1.', 'IPD Admission', m.admissions.total],
        ['14.3.1.a', 'IPD Admission Male- Children<18yrs', m.admissions.maleChild.length],
        ['14.3.1.b', 'IPD Admission Male- Adults <60yrs', m.admissions.maleAdult.length],
        ['14.3.1.c', 'IPD Admission Female- Children<18yrs', m.admissions.femaleChild.length],
        ['14.3.1.d', 'IPD Admission Female- Adults<60yrs', m.admissions.femaleAdult.length],
        ['14.3.1.e', 'IPD Admission Geriatric->=60yrs', m.admissions.geriatric.length],
        ['14.3.2.', 'IPD Discharge', m.discharges.total],
        ['14.3.2.a', 'IPD Discharge Male- Children<18yrs', m.discharges.maleChild.length],
        ['14.3.2.b', 'IPD Discharge Male- Adults<60yrs', m.discharges.maleAdult.length],
        ['14.3.2.c', 'IPD Discharge Female- Children<18yrs', m.discharges.femaleChild.length],
        ['14.3.2.d', 'IPD Discharge Female- Adults<60yrs', m.discharges.femaleAdult.length],
        ['14.3.2.e', 'IPD Discharge Geriatric->=60yrs', m.discharges.geriatric.length],
        ['14.3.3.', 'IPD Referred Out', m.referred.total],
        ['14.3.3.a', 'IPD Referred Male- Children<18yrs', m.referred.maleChild.length],
        ['14.3.3.b', 'IPD Referred Male- Adults<60yrs', m.referred.maleAdult.length],
        ['14.3.3.c', 'IPD Referred Female- Children<18yrs', m.referred.femaleChild.length],
        ['14.3.3.d', 'IPD Referred Female- Adults<60yrs', m.referred.femaleAdult.length],
        ['14.3.3.e', 'IPD Referred Geriatric->=60yrs', m.referred.geriatric.length],
        ['14.3.4.', 'IPD Deaths', m.deaths.total],
        ['14.3.4.a', 'IPD Deaths Male- Children<18yrs', m.deaths.maleChild.length],
        ['14.3.4.b', 'IPD Deaths Male- Adults<60yrs', m.deaths.maleAdult.length],
        ['14.3.4.c', 'IPD Deaths Female- Children<18yrs', m.deaths.femaleChild.length],
        ['14.3.4.d', 'IPD Deaths Female- Adults<60yrs', m.deaths.femaleAdult.length],
        ['14.3.4.e', 'IPD Deaths Geriatric->=60yrs', m.deaths.geriatric.length]
      ];

      const ws = XLSX.utils.aoa_to_sheet(excelData);
      ws['!cols'] = [{ wch: 15 }, { wch: 55 }, { wch: 18 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'HMIS_IPD_Report');
      XLSX.writeFile(wb, `HMIS-IPD-Report-${selectedMonth}.xlsx`);
    } catch (err) {
      alert('Error generating Excel: ' + err.message);
    }
  };

  // SEND EMAIL TO viruthachalamgh@gmail.com
  const handleSendEmail = async () => {
    const emailToUse = targetEmail.trim() || DEFAULT_EMAIL;
    setSendingEmail(true);
    setEmailSuccessMsg('');
    setEmailErrorMsg('');

    try {
      // 1. Build Base64 PDF
      const doc = buildPdfDoc();
      const pdfBase64 = doc.output('datauristring');

      // 2. Build HTML Body
      const htmlBody = generateEmailHtml();
      const monthName = getMonthDisplay(selectedMonth);

      // 3. Post to backend dispatch endpoint
      const payload = {
        toEmail: emailToUse,
        month: selectedMonth,
        subject: `HMIS IPD Monthly Report - ${monthName} - GH Vridhachalam`,
        htmlContent: htmlBody,
        pdfBase64: pdfBase64
      };

      const res = await fetch(`${API_BASE_URL}/api/patients/send-hmis-report-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false) {
        setEmailSuccessMsg(`HMIS Report for ${monthName} successfully sent to ${emailToUse}!`);
      } else {
        throw new Error(data.message || data.error || 'Server returned an error sending email');
      }
    } catch (err) {
      console.warn('Backend email error, preparing direct fallback:', err);
      setEmailErrorMsg(`Note: ${err.message}. You can also use the Download PDF button or forward directly.`);
    } finally {
      setSendingEmail(false);
    }
  };

  const m = hmisMetrics;
  const monthName = getMonthDisplay(selectedMonth);

  return (
    <div style={{ padding: '1.25rem', backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      
      {/* Top Banner (Style matching HMIS National Portal in Image 2) */}
      <div style={{
        backgroundColor: '#b91c1c', 
        borderRadius: '8px 8px 0 0', 
        padding: '0.6rem 1.25rem', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        color: '#ffffff',
        boxShadow: '0 2px 4px rgba(0,0,0,0.08)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', fontSize: '0.92rem', fontWeight: '600' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.2)', padding: '0.25rem 0.6rem', borderRadius: '4px' }}>
            <Building2 size={16} /> HMIS PORTAL
          </span>
          <span style={{ opacity: 0.9 }}>Data Entry</span>
          <span style={{ borderBottom: '2px solid #ffffff', paddingBottom: '2px' }}>Reports</span>
          <span style={{ opacity: 0.9 }}>View Map</span>
          <span style={{ opacity: 0.9 }}>Download</span>
          <span style={{ opacity: 0.9 }}>Publications</span>
        </div>
        <div style={{ fontSize: '0.85rem', opacity: 0.95 }}>
          Govt. Hospital, Vridhachalam
        </div>
      </div>

      {/* Control Card: Month Select & Action Buttons */}
      <div style={{
        backgroundColor: '#ffffff', 
        border: '1px solid #e2e8f0', 
        borderTop: 'none',
        borderRadius: '0 0 8px 8px', 
        padding: '1.25rem', 
        marginBottom: '1.25rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          
          {/* Month Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700', color: '#1e293b', fontSize: '0.95rem' }}>
              <Calendar size={18} color="#b91c1c" />
              <span>Select Month:</span>
            </div>
            <input 
              type="month" 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{
                padding: '0.5rem 0.85rem',
                border: '2px solid #cbd5e1',
                borderRadius: '6px',
                fontSize: '0.95rem',
                fontWeight: '600',
                color: '#0f172a',
                outline: 'none',
                backgroundColor: '#ffffff'
              }}
            />
            <button
              onClick={fetchMonthData}
              disabled={loading}
              title="Refresh Data"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.5rem 0.75rem',
                backgroundColor: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: '600',
                color: '#475569'
              }}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Email Box & Send Button */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.65rem', border: '1px solid #cbd5e1', borderRadius: '6px' }}>
              <Mail size={16} color="#64748b" />
              <input 
                type="email"
                value={targetEmail}
                onChange={(e) => setTargetEmail(e.target.value)}
                placeholder="viruthachalamgh@gmail.com"
                style={{
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: '0.88rem',
                  fontWeight: '600',
                  color: '#0f172a',
                  width: '210px'
                }}
              />
            </div>

            {/* SEND EMAIL BUTTON (Requested by User) */}
            <button
              onClick={handleSendEmail}
              disabled={sendingEmail || loading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 1.15rem',
                backgroundColor: sendingEmail ? '#9ca3af' : '#dc2626',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '0.92rem',
                cursor: sendingEmail ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
                transition: 'all 0.2s'
              }}
            >
              <Send size={16} />
              <span>{sendingEmail ? 'Sending Email...' : 'Send to viruthachalamgh@gmail.com'}</span>
            </button>

            {/* PDF Export */}
            <button
              onClick={handleDownloadPdf}
              disabled={loading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                backgroundColor: '#ffffff',
                color: '#b91c1c',
                border: '1.5px solid #b91c1c',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              <Download size={16} />
              <span>PDF</span>
            </button>

            {/* Excel Export */}
            <button
              onClick={handleDownloadExcel}
              disabled={loading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.95rem',
                backgroundColor: '#ffffff',
                color: '#16a34a',
                border: '1.5px solid #16a34a',
                borderRadius: '6px',
                fontWeight: '700',
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              <FileSpreadsheet size={16} />
              <span>Excel</span>
            </button>
          </div>
        </div>

        {/* Email Feedback Notifications */}
        {emailSuccessMsg && (
          <div style={{
            marginTop: '0.85rem',
            padding: '0.65rem 1rem',
            backgroundColor: '#dcfce7',
            border: '1px solid #86efac',
            borderRadius: '6px',
            color: '#15803d',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}>
            <CheckCircle2 size={18} />
            <span>{emailSuccessMsg}</span>
          </div>
        )}

        {emailErrorMsg && (
          <div style={{
            marginTop: '0.85rem',
            padding: '0.65rem 1rem',
            backgroundColor: '#fee2e2',
            border: '1px solid #fca5a5',
            borderRadius: '6px',
            color: '#b91c1c',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}>
            <AlertCircle size={18} />
            <span>{emailErrorMsg}</span>
          </div>
        )}
      </div>

      {/* Summary KPI Badges */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', borderLeft: '4px solid #16a34a' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>14.3.1 Total IPD Admissions</div>
          <div style={{ fontSize: '1.65rem', fontWeight: '800', color: '#16a34a', marginTop: '0.25rem' }}>{m.admissions.total}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Month of {monthName}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', borderLeft: '4px solid #2563eb' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>14.3.2 Total IPD Discharges</div>
          <div style={{ fontSize: '1.65rem', fontWeight: '800', color: '#2563eb', marginTop: '0.25rem' }}>{m.discharges.total}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Month of {monthName}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', borderLeft: '4px solid #d97706' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>14.3.3 Total Referred Out</div>
          <div style={{ fontSize: '1.65rem', fontWeight: '800', color: '#d97706', marginTop: '0.25rem' }}>{m.referred.total}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Month of {monthName}</div>
        </div>
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', borderLeft: '4px solid #dc2626' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>14.3.4 Total IPD Deaths</div>
          <div style={{ fontSize: '1.65rem', fontWeight: '800', color: '#dc2626', marginTop: '0.25rem' }}>{m.deaths.total}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Month of {monthName}</div>
        </div>
      </div>

      {/* Main Table Card (Image 2 HMIS Format) */}
      <div style={{
        backgroundColor: '#ffffff', 
        border: '1px solid #cbd5e1', 
        borderRadius: '8px', 
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
      }}>
        <div style={{
          backgroundColor: '#f1f5f9', 
          borderBottom: '1.5px solid #cbd5e1', 
          padding: '0.75rem 1.25rem', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between'
        }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: '700' }}>
              HMIS Standard Report Format: 14.3 Inpatient Details
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
              Reporting Month: <strong>{monthName}</strong> • Click any count number to see the patient list
            </p>
          </div>
          {loading && (
            <span style={{ fontSize: '0.85rem', color: '#b91c1c', fontWeight: '600' }}>Loading records...</span>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.92rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#e2e8f0', color: '#334155', borderBottom: '1.5px solid #cbd5e1' }}>
                <th style={{ padding: '0.65rem 1rem', width: '120px', borderRight: '1px solid #cbd5e1' }}>Code</th>
                <th style={{ padding: '0.65rem 1rem', borderRight: '1px solid #cbd5e1' }}>Indicator / Inpatient Details</th>
                <th style={{ padding: '0.65rem 1rem', width: '160px', textAlign: 'right' }}>Monthly Count</th>
              </tr>
            </thead>
            <tbody>
              
              {/* 14.2.2.a AYUSH */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #e2e8f0', fontWeight: '600', color: '#475569' }}>14.2.2.a</td>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #e2e8f0' }}>Out of above, number of specialist AYUSH OPD services provided - New</td>
                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '700', color: '#0f172a' }}>0</td>
              </tr>

              {/* 14.3 Inpatient details Section Header */}
              <tr style={{ backgroundColor: '#e2e8f0', borderBottom: '1.5px solid #cbd5e1', fontWeight: '800' }}>
                <td style={{ padding: '0.65rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>14.3.</td>
                <td style={{ padding: '0.65rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }} colSpan={2}>
                  Inpatient details
                </td>
              </tr>

              {/* 14.3.1 IPD Admission Group */}
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', fontWeight: '700' }}>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>14.3.1.</td>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>
                  IPD Admission
                </td>
                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800', color: '#16a34a' }}>
                  {m.admissions.total}
                </td>
              </tr>

              {/* 14.3.1.a Male Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.1.a</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Admission Male- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Admission: Male Children < 18 yrs', m.admissions.maleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.admissions.maleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.1.b Male Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.1.b</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Admission Male- Adults &lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Admission: Male Adults 18-59 yrs', m.admissions.maleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.admissions.maleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.1.c Female Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.1.c</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Admission Female- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Admission: Female Children < 18 yrs', m.admissions.femaleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.admissions.femaleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.1.d Female Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.1.d</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Admission Female- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Admission: Female Adults 18-59 yrs', m.admissions.femaleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.admissions.femaleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.1.e Geriatric >=60 */}
              <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.1.e</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Admission Geriatric-&gt;=60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Admission: Geriatric >= 60 yrs', m.admissions.geriatric)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.admissions.geriatric.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.2 IPD Discharge Group */}
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', fontWeight: '700' }}>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>14.3.2.</td>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>
                  IPD Discharge
                </td>
                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800', color: '#2563eb' }}>
                  {m.discharges.total}
                </td>
              </tr>

              {/* 14.3.2.a Discharge Male Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.2.a</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Discharge Male- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Discharge: Male Children < 18 yrs', m.discharges.maleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.discharges.maleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.2.b Discharge Male Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.2.b</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Discharge Male- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Discharge: Male Adults 18-59 yrs', m.discharges.maleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.discharges.maleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.2.c Discharge Female Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.2.c</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Discharge Female- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Discharge: Female Children < 18 yrs', m.discharges.femaleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.discharges.femaleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.2.d Discharge Female Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.2.d</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Discharge Female- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Discharge: Female Adults 18-59 yrs', m.discharges.femaleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.discharges.femaleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.2.e Discharge Geriatric >=60 */}
              <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.2.e</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Discharge Geriatric-&gt;=60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Discharge: Geriatric >= 60 yrs', m.discharges.geriatric)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.discharges.geriatric.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.3 IPD Referred Out Group */}
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', fontWeight: '700' }}>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>14.3.3.</td>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>
                  IPD Referred Out
                </td>
                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800', color: '#d97706' }}>
                  {m.referred.total}
                </td>
              </tr>

              {/* 14.3.3.a Referred Male Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.3.a</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Referred Male- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Referred: Male Children < 18 yrs', m.referred.maleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.referred.maleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.3.b Referred Male Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.3.b</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Referred Male- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Referred: Male Adults 18-59 yrs', m.referred.maleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.referred.maleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.3.c Referred Female Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.3.c</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Referred Female- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Referred: Female Children < 18 yrs', m.referred.femaleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.referred.femaleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.3.d Referred Female Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.3.d</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Referred Female- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Referred: Female Adults 18-59 yrs', m.referred.femaleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.referred.femaleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.3.e Referred Geriatric >=60 */}
              <tr style={{ borderBottom: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.3.e</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Referred Geriatric-&gt;=60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Referred: Geriatric >= 60 yrs', m.referred.geriatric)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.referred.geriatric.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.4 IPD Deaths Group */}
              <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', fontWeight: '700' }}>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>14.3.4.</td>
                <td style={{ padding: '0.6rem 1rem', borderRight: '1px solid #cbd5e1', color: '#0f172a' }}>
                  IPD Deaths
                </td>
                <td style={{ padding: '0.6rem 1rem', textAlign: 'right', fontWeight: '800', color: '#dc2626' }}>
                  {m.deaths.total}
                </td>
              </tr>

              {/* 14.3.4.a Deaths Male Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.4.a</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Deaths Male- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Deaths: Male Children < 18 yrs', m.deaths.maleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.deaths.maleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.4.b Deaths Male Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.4.b</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Deaths Male- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Deaths: Male Adults 18-59 yrs', m.deaths.maleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.deaths.maleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.4.c Deaths Female Children <18 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.4.c</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Deaths Female- Children&lt;18yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Deaths: Female Children < 18 yrs', m.deaths.femaleChild)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.deaths.femaleChild.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.4.d Deaths Female Adults <60 */}
              <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.4.d</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Deaths Female- Adults&lt;60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Deaths: Female Adults 18-59 yrs', m.deaths.femaleAdult)}
                    style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.deaths.femaleAdult.length}
                  </button>
                </td>
              </tr>

              {/* 14.3.4.e Deaths Geriatric >=60 */}
              <tr style={{ backgroundColor: '#ffffff' }}>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0', color: '#64748b' }}>14.3.4.e</td>
                <td style={{ padding: '0.55rem 1rem 0.55rem 2rem', borderRight: '1px solid #e2e8f0' }}>
                  IPD Deaths Geriatric-&gt;=60yrs
                </td>
                <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => openDrilldown('IPD Deaths: Geriatric >= 60 yrs', m.deaths.geriatric)}
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '0.2rem 0.6rem', fontWeight: '700', cursor: 'pointer', color: '#0f172a' }}
                  >
                    {m.deaths.geriatric.length}
                  </button>
                </td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>

      {/* Drilldown Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '8px',
            width: '100%',
            maxWidth: '900px',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1rem 1.25rem',
              backgroundColor: '#b91c1c',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '700' }}>{modalTitle}</h4>
                <p style={{ margin: '2px 0 0', fontSize: '0.82rem', opacity: 0.9 }}>
                  Total Patients: {modalPatients.length} • Month: {monthName}
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1rem', overflowY: 'auto', flex: 1 }}>
              {modalPatients.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No patients found for this category.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                      <th style={{ padding: '0.5rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>IP / Patient ID</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Patient Name</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Age</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Gender</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Ward</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Date</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Type / Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalPatients.map((p, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                        <td style={{ padding: '0.5rem 0.75rem', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ padding: '0.5rem 0.75rem', fontWeight: '700', color: '#0f172a' }}>{p.patientId || p.customPatientId || '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.patientName || '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.age ?? '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.gender || '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.dischargeWard || p.wardName || p.admissionWard || p.ward || '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem' }}>{p.dischargeDate || p.admissionDate || '-'}</td>
                        <td style={{ padding: '0.5rem 0.75rem', color: '#b91c1c', fontWeight: '600' }}>{p.dischargeType || p.caseType || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '0.75rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', textAlign: 'right' }}>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{ padding: '0.45rem 1rem', backgroundColor: '#475569', color: '#ffffff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spinning CSS animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}
