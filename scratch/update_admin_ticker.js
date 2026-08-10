const fs = require('fs');

const filepath = "f:\\Hospital-Admission-System-main\\frontend\\src\\pages\\AdminDashboard.jsx";

let content = fs.readFileSync(filepath, 'utf-8');

// Add import
if (!content.includes("import RunningTicker from '../components/dashboard/RunningTicker'")) {
  content = content.replace(
    "import React, { useState, useEffect, useRef } from 'react';",
    "import React, { useState, useEffect, useRef } from 'react';\nimport RunningTicker from '../components/dashboard/RunningTicker';"
  );
}

// Add component
// The user wanted it below Header and above Summary Cards (which means above `.new-adm-stats-boxes`)
// But wait, the header is only present for activeTab !== 'ADMISSION' or it has `marginBottom: activeTab === 'ADMISSION' ? '0.25rem' : '2rem'`.
// The user wants it in the Admission Dashboard specifically ("Admission Dashboard-ல் Header-க்கு கீழே, Summary Cards-க்கு மேலே").
// The `Header` block ends around line 2916 (which I checked earlier).
// Actually, let's just put it right after the `<header ...>` block ends.
// We can find `</header>` and replace it with `</header>\n        {activeTab === 'ADMISSION' && <RunningTicker />}`

if (!content.includes("<RunningTicker />")) {
  content = content.replace(
    /<\/header>\s*/,
    "</header>\n        {activeTab === 'ADMISSION' && <RunningTicker />}\n        "
  );
}

fs.writeFileSync(filepath, content, 'utf-8');
console.log("Done inserting RunningTicker into AdminDashboard");
