const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('./postit.db');

const hash = bcrypt.hashSync('nilo@@1254', 10);
db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['samuel.martins', hash, 'user'], (err) => {
  if (err) console.log('Erro:', err.message);
  else console.log('Usuário samuel.martins criado com sucesso!');
  db.close();
});