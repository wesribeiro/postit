const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('./postit.db');

db.all("SELECT id, username, role FROM users", [], (err, rows) => {
  if (err) {
    console.log('Erro:', err.message);
  } else if (rows.length === 0) {
    console.log('Nenhum usuário encontrado. Criando...');
    const hash = bcrypt.hashSync('wess@@1254', 10);
    db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['wess', hash, 'admin'], (err) => {
      if (err) console.log('Erro ao criar wess:', err.message);
      else {
        const hash2 = bcrypt.hashSync('nilo@@1254', 10);
        db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['samuel.martins', hash2, 'user'], (err) => {
          if (err) console.log('Erro ao criar samuel.martins:', err.message);
          else console.log('Usuários criados com sucesso!');
          db.close();
        });
      }
    });
  } else {
    console.log('Usuários existentes:', rows);
    db.close();
  }
});