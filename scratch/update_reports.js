const fs = require('fs');
const path = require('path');

const srcDir = "f:\\Hospital-Admission-System-main\\frontend\\src\\components\\reports";

const components = ['AdmissionReport.jsx', 'DietReport.jsx', 'DischargeReport.jsx'];

components.forEach(file => {
  const filepath = path.join(srcDir, file);
  let content = fs.readFileSync(filepath, 'utf-8');

  // Add import if not exists
  if (!content.includes("import { formatTime12Hour } from '../../utils/timeFormat'")) {
    content = content.replace(
      "import React,",
      "import { formatTime12Hour } from '../../utils/timeFormat';\nimport React,"
    );
  }

  // Replace p.admissionTime and p.dischargeTime usages safely
  // E.g., {p.admissionTime} -> {formatTime12Hour(p.admissionTime)}
  content = content.replace(/\{p\.admissionTime\}/g, "{formatTime12Hour(p.admissionTime)}");
  content = content.replace(/\{p\.dischargeTime\}/g, "{formatTime12Hour(p.dischargeTime)}");
  
  // Also handle cases like `p.admissionTime,` inside arrays (e.g. excel export)
  content = content.replace(/p\.admissionTime(?!\w)(?! *\|\|)/g, "formatTime12Hour(p.admissionTime)");
  content = content.replace(/p\.dischargeTime(?!\w)(?! *\|\|)/g, "formatTime12Hour(p.dischargeTime)");

  // Re-fix some cases where it might have replaced inside || ''
  // E.g., formatTime12Hour(p.admissionTime) || '' -> formatTime12Hour(p.admissionTime || '')
  content = content.replace(/p\.admissionTime \|\| ''/g, "formatTime12Hour(p.admissionTime || '')");
  content = content.replace(/p\.dischargeTime \|\| ''/g, "formatTime12Hour(p.dischargeTime || '')");

  fs.writeFileSync(filepath, content, 'utf-8');
});

console.log("Done updating reports");
