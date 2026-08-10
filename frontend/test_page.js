import puppeteer from 'puppeteer';
import { spawn } from 'child_process';

async function run() {
  const server = spawn('npm', ['run', 'preview'], { cwd: '.', shell: true });
  
  await new Promise(r => setTimeout(r, 2000));
  
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  page.on('requestfailed', request => console.log('REQUEST FAILED:', request.url(), request.failure().errorText));
  
  try {
    await page.goto('http://localhost:4173', { waitUntil: 'networkidle0' });
    console.log("Page loaded successfully.");
  } catch (e) {
    console.log("Error loading page:", e);
  }
  
  await browser.close();
  server.kill();
  process.exit(0);
}

run();
