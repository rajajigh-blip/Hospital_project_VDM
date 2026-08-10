import puppeteer from 'puppeteer';
import { spawn } from 'child_process';

async function run() {
  const server = spawn('npx', ['serve', '-s', 'dist', '-p', '5000'], { cwd: '.', shell: true });
  
  await new Promise(r => setTimeout(r, 4000)); // wait for serve to start
  
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  
  try {
    await page.goto('http://localhost:5000', { waitUntil: 'networkidle0' });
    console.log("PAGE LOADED. Errors found:", errors.length);
    errors.forEach(e => console.log("ERROR:", e));
  } catch (e) {
    console.log("PUPPETEER ERROR:", e);
  }
  
  await browser.close();
  server.kill();
  process.exit(0);
}

run();
