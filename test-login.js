const http = require('http');

function testLogin(username, password) {
  const data = JSON.stringify({ username, password });
  const options = {
    hostname: 'localhost',
    port: 5502,
    path: '/api/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': data.length
    }
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        resolve({ status: res.statusCode, body: body });
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function run() {
  console.log('=== Teste wess ===');
  const r1 = await testLogin('wess', 'wess@@1254');
  console.log(r1);
  
  console.log('\n=== Teste samuel.martins ===');
  const r2 = await testLogin('samuel.martins', 'nilo@@1254');
  console.log(r2);
}

run().catch(console.error);