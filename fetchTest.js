fetch('https://api.ghvdm.org/api/letters/register', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Origin': 'https://www.ghvdm.org'
  },
  body: JSON.stringify({
    username: 'rajajii',
    password: 'password123'
  })
})
.then(async res => {
  console.log('Status:', res.status);
  console.log('Body:', await res.text());
})
.catch(err => console.error('Error:', err));
