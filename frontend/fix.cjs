const fs = require('fs');
let c = fs.readFileSync('src/pages/DistributeOfficerDashboard.jsx', 'utf8');
c = c.replace(/showToast\('error', (.+?)\);/g, 'showToast($1, \'error\');');
c = c.replace(/showToast\('success', (.+?)\);/g, 'showToast($1, \'success\');');
fs.writeFileSync('src/pages/DistributeOfficerDashboard.jsx', c);
