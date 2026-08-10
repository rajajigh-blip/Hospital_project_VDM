fetch('http://localhost:8080/api/letters/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    username: 'test',
    password: 'testpassword'
  })
})
.then(async res => {
  console.log('--- LOCAL LOGIN TEST ---');
  console.log('Status:', res.status);
  console.log('Body:', await res.text());
})
.catch(err => console.error('Login Test Error:', err));

fetch('http://localhost:8080/api/letters/register', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    username: 'rajaji_local',
    password: 'password123',
    role: 'CLERK',
    name: 'Rajaji Local',
    section: 'Entry',
    email: 'rajaji.local@gmail.com',
    phone: '9442831005'
  })
})
.then(async res => {
  console.log('--- LOCAL REGISTER TEST ---');
  console.log('Status:', res.status);
  console.log('Body:', await res.text());
})
.catch(err => console.error('Register Test Error:', err));
