const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 5502;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname)));

app.use((req, res, next) => {
  console.log('>>', req.method, req.path, 'Body:', JSON.stringify(req.body).substring(0, 200));
  next();
});

const dbPath = path.join(__dirname, 'postit.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS project_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    code_type TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    bg_color TEXT DEFAULT '#1a1a1e',
    text_color TEXT DEFAULT '#e8e8e8',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS shared_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    shared_with INTEGER NOT NULL,
    shared_by INTEGER NOT NULL,
    shared_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
    FOREIGN KEY (shared_with) REFERENCES users(id),
    FOREIGN KEY (shared_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    assigned_to INTEGER NOT NULL,
    created_by INTEGER NOT NULL,
    status TEXT DEFAULT 'open',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assigned_to) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS task_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    content TEXT,
    image TEXT,
    author_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    text TEXT,
    image TEXT,
    read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  )`);


  db.get("SELECT id FROM users WHERE username = 'wess'", (err, row) => {
    if (!row) {
      const hash = bcrypt.hashSync('wess@@1254', 10);
      db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['wess', hash, 'admin'], (err) => {
        if (!err) {
          const hash2 = bcrypt.hashSync('nilo@@1254', 10);
          db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['samuel.martins', hash2, 'user']);
        }
      });
    }
  });
});

function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// Auth
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('Login attempt:', username);
    const user = await get("SELECT * FROM users WHERE username = ?", [username]);
    console.log('User found:', user ? 'yes' : 'no');
    if (!user) {
      return res.status(401).json({ error: 'Usuário ou senha incorretos' });
    }
    const passwordMatch = bcrypt.compareSync(password, user.password);
    console.log('Password match:', passwordMatch);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Usuário ou senha incorretos' });
    }
    res.json({ id: user.id, username: user.username, role: user.role });
  } catch (e) {
    console.error('Login error:', e);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const users = await query("SELECT id, username, role, created_at FROM users ORDER BY username");
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { username, password, role } = req.body;
    const hash = bcrypt.hashSync(password, 10);
    const result = await run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", [username, hash, role || 'user']);
    res.json({ id: result.lastID, username, role: role || 'user' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (password) {
      const hash = bcrypt.hashSync(password, 10);
      await run("UPDATE users SET username = ?, password = ?, role = ? WHERE id = ?", [username, hash, role, req.params.id]);
    } else {
      await run("UPDATE users SET username = ?, role = ? WHERE id = ?", [username, role, req.params.id]);
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/users/:id', async (req, res) => {
  try {
    await run("DELETE FROM users WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Projects
app.get('/api/projects/:userId', async (req, res) => {
  try {
    const projects = await query("SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC", [req.params.userId]);
    for (const p of projects) {
      p.items = await query("SELECT * FROM project_items WHERE project_id = ?", [p.id]);
    }
    res.json(projects);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const { user_id, name } = req.body;
    const result = await run("INSERT INTO projects (user_id, name) VALUES (?, ?)", [user_id, name]);
    res.json({ id: result.lastID, user_id, name, items: [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    await run("DELETE FROM project_items WHERE project_id = ?", [req.params.id]);
    await run("DELETE FROM projects WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/projects/:id/items', async (req, res) => {
  try {
    const { title, content, code_type } = req.body;
    const result = await run("INSERT INTO project_items (project_id, title, content, code_type) VALUES (?, ?, ?, ?)", [req.params.id, title, content, code_type]);
    res.json({ id: result.lastID, title, content, code_type });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Notes
app.get('/api/notes/:userId', async (req, res) => {
  try {
    const notes = await query("SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC", [req.params.userId]);
    res.json(notes);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/notes/shared/:userId', async (req, res) => {
  try {
    const notes = await query(`
      SELECT n.*, sn.shared_by, u.username as shared_by_username 
      FROM notes n 
      JOIN shared_notes sn ON n.id = sn.note_id 
      JOIN users u ON sn.shared_by = u.id
      WHERE sn.shared_with = ?
      ORDER BY n.updated_at DESC
    `, [req.params.userId]);
    res.json(notes);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/notes', async (req, res) => {
  try {
    const { user_id, title, content, bg_color, text_color } = req.body;
    const result = await run("INSERT INTO notes (user_id, title, content, bg_color, text_color) VALUES (?, ?, ?, ?, ?)", [user_id, title, content, bg_color, text_color]);
    res.json({ id: result.lastID, user_id, title, content, bg_color, text_color });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/notes/:id', async (req, res) => {
  try {
    const { title, content, bg_color, text_color } = req.body;
    await run("UPDATE notes SET title = ?, content = ?, bg_color = ?, text_color = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [title, content, bg_color, text_color, req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/notes/:id', async (req, res) => {
  try {
    await run("DELETE FROM notes WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/notes/:id/share', async (req, res) => {
  try {
    const { shared_with } = req.body;
    const shared_by = req.body.user_id;
    await run("INSERT OR REPLACE INTO shared_notes (note_id, shared_with, shared_by) VALUES (?, ?, ?)", [req.params.id, shared_with, shared_by]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/notes/:id/share/:userId', async (req, res) => {
  try {
    await run("DELETE FROM shared_notes WHERE note_id = ? AND shared_with = ?", [req.params.id, req.params.userId]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Tasks
app.get('/api/tasks/:userId', async (req, res) => {
  try {
    const tasks = await query("SELECT * FROM tasks WHERE assigned_to = ? OR created_by = ? ORDER BY created_at DESC", [req.params.userId, req.params.userId]);
    res.json(tasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/tasks', async (req, res) => {
  try {
    const tasks = await query("SELECT * FROM tasks ORDER BY created_at DESC");
    res.json(tasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  try {
    const { title, description, assigned_to, created_by } = req.body;
    const result = await run("INSERT INTO tasks (title, description, assigned_to, created_by) VALUES (?, ?, ?, ?)", [title, description, assigned_to, created_by]);
    res.json({ id: result.lastID, title, description, assigned_to, created_by, status: 'open' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/tasks/:id', async (req, res) => {
  try {
    const { title, description, assigned_to, status } = req.body;
    await run("UPDATE tasks SET title = ?, description = ?, assigned_to = ?, status = ? WHERE id = ?", [title, description, assigned_to, status, req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/tasks/:id/updates', async (req, res) => {
  try {
    const updates = await query("SELECT * FROM task_updates WHERE task_id = ? ORDER BY created_at DESC", [req.params.id]);
    res.json(updates);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/tasks/:id/updates', async (req, res) => {
  try {
    const { content, image, author_id } = req.body;
    const result = await run("INSERT INTO task_updates (task_id, content, image, author_id) VALUES (?, ?, ?, ?)", [req.params.id, content, image, author_id]);
    res.json({ id: result.lastID, content, image });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Subtasks
app.get('/api/tasks/:id/subtasks', async (req, res) => {
  try {
    const subtasks = await query("SELECT * FROM subtasks WHERE task_id = ? ORDER BY created_at ASC", [req.params.id]);
    res.json(subtasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/tasks/:id/subtasks', async (req, res) => {
  try {
    const { title } = req.body;
    const result = await run("INSERT INTO subtasks (task_id, title) VALUES (?, ?)", [req.params.id, title]);
    res.json({ id: result.lastID, title, completed: 0 });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/subtasks/:id', async (req, res) => {
  try {
    const { completed } = req.body;
    await run("UPDATE subtasks SET completed = ? WHERE id = ?", [completed, req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/subtasks/:id', async (req, res) => {
  try {
    await run("DELETE FROM subtasks WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


// Messages
app.get('/api/messages/:userId/:otherId', async (req, res) => {
  try {
    const messages = await query(`
      SELECT * FROM messages 
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at ASC
    `, [req.params.userId, req.params.otherId, req.params.otherId, req.params.userId]);
    res.json(messages);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/messages/unread/:userId', async (req, res) => {
  try {
    const count = await get("SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND read = 0", [req.params.userId]);
    res.json(count);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/messages', async (req, res) => {
  try {
    console.log('Received body:', req.body);
    const sender_id = parseInt(req.body.sender_id);
    const receiver_id = parseInt(req.body.receiver_id);
    const text = req.body.text || '';
    const image = req.body.image || null;
    
    console.log('Parsed:', sender_id, receiver_id, text);
    
    const result = await run("INSERT INTO messages (sender_id, receiver_id, text, image) VALUES (?, ?, ?, ?)", [sender_id, receiver_id, text, image]);
    res.json({ id: result.lastID, sender_id, receiver_id, text, image });
  } catch (e) {
    console.error('Error inserting message:', e);
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/messages/read/:userId/:otherId', async (req, res) => {
  try {
    await run("UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ?", [req.params.otherId, req.params.userId]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/messages/:id', async (req, res) => {
  try {
    await run("DELETE FROM messages WHERE id = ?", [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Notifications
app.get('/api/notifications/:userId', async (req, res) => {
  try {
    const notifications = await query("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", [req.params.userId]);
    res.json(notifications);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/notifications', async (req, res) => {
  try {
    const { user_id, message } = req.body;
    const result = await run("INSERT INTO notifications (user_id, message) VALUES (?, ?)", [user_id, message]);
    res.json({ id: result.lastID });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/notifications/read/:userId', async (req, res) => {
  try {
    await run("UPDATE notifications SET read = 1 WHERE user_id = ?", [req.params.userId]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando em http://0.0.0.0:${PORT}`);
  console.log(`Acesse pela rede usando: http://[SEU_IP]:${PORT}`);
});