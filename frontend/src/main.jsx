import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './i18n';

// Global Fetch Interceptor for JWT Security
const originalFetch = window.fetch;
window.fetch = async function (url, options = {}) {
  options.headers = options.headers || {};

  // ✅ Pick whichever token is available — jwtToken (other sections) OR lettersToken
  const token = localStorage.getItem('jwtToken') || localStorage.getItem('lettersToken');

  if (token) {
    if (options.headers instanceof Headers) {
      if (!options.headers.has('Authorization')) {
        options.headers.set('Authorization', `Bearer ${token}`);
      }
    } else {
      if (!options.headers['Authorization']) {
        options.headers['Authorization'] = `Bearer ${token}`;
      }
    }
  }

  const response = await originalFetch(url, options);

  // ✅ On 401 — clear ALL tokens and redirect to correct login
  if (response.status === 401) {
    const path = window.location.pathname;
    if (path !== '/' && !path.includes('/login') && !path.includes('/register')) {
      // Clear main section tokens
      localStorage.removeItem('jwtToken');

      // ✅ Also clear letter section tokens & session data
      localStorage.removeItem('lettersToken');
      sessionStorage.removeItem('letterRole');
      sessionStorage.removeItem('letterUsername');

      // Redirect to correct login based on current path
      if (path.includes('/letters')) {
        window.location.href = '/letters-login';
      } else {
        window.location.href = '/';
      }
    }
  }

  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
