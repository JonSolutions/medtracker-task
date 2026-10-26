const http = require('http');
const fs = require('fs');

const postData = JSON.stringify({ name: 'Seed Patient' });
const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/patients',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    fs.writeFileSync('fixture.json', data);
    console.log('Seed fixture written to fixture.json');
  });
});

req.on('error', (e) => {
  console.error(`Problem with seed request: ${e.message}`);
});

req.write(postData);
req.end();
