const http = require('http');

function sendMessage(senderId, receiverId, text) {
  const data = JSON.stringify({
    sender_id: senderId,
    receiver_id: receiverId,
    text: text,
    image: null
  });
  
  const options = {
    hostname: 'localhost',
    port: 5502,
    path: '/api/messages',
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
  console.log('=== Enviando mensagem de wess (1) para samuel.martins (2) ===');
  const r = await sendMessage(1, 2, 'Olá Samuel!');
  console.log(r);
}

run().catch(console.error);