import puppeteer from 'puppeteer';

async function testUrl(url) {
  console.log(`\n================ Testing ${url} ================`);
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  
  const errors = [];
  const logs = [];
  page.on('console', msg => {
    logs.push(`[${msg.type()}] ${msg.text()}`);
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', error => errors.push(error.stack || error.message));
  
  try {
    await page.goto(url + '/assistant-login?role=RC', { waitUntil: 'domcontentloaded', timeout: 15000 });
    console.log("Login Page Title:", await page.title());
    
    await page.evaluate(() => {
      localStorage.setItem('jwtToken', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJyY0BnaHZkbS5vcmciLCJyb2xlIjoiQVNTSVNUQU5UIiwiaWF0IjoxNTE2MjM5MDIyfQ.4X-x3Wq79e5yE3x');
      localStorage.setItem('assistantType', 'RC');
      localStorage.setItem('assistantName', 'Record Clerk');
      localStorage.setItem('userRole', 'ASSISTANT');
    });

    await page.goto(url + '/assistant-dashboard', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await new Promise(r => setTimeout(r, 3000));
    
    const bodyText = await page.evaluate(() => document.body.innerText);
    console.log("Dashboard Loaded Length:", bodyText.length);
    console.log("Dashboard Preview:\n", bodyText.substring(0, 300));
    console.log("Errors found:", errors);
  } catch (e) {
    console.log("Exception:", e.message);
  } finally {
    await browser.close();
  }
}

async function run() {
  await testUrl('https://frontend-ten-mu-29.vercel.app');
  await testUrl('https://www.ghvdm.org');
  process.exit(0);
}

run();

