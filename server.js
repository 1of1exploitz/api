const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'db.json');

function loadDatabase() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { allowedUserIds: [] };
  }
}

function saveDatabase(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function parseJsonBody(req, callback) {
  let body = '';
  req.on('data', chunk => {
    body += chunk;
  });
  req.on('end', () => {
    if (!body) {
      callback(null, {});
      return;
    }
    try {
      callback(null, JSON.parse(body));
    } catch (err) {
      callback(err);
    }
  });
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const db = loadDatabase();
  const respondJson = (status, payload) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };

  const checkUserPaths = ['/check-user', '/checkUser', '/checkuser'];

  if (req.method === 'GET' && checkUserPaths.includes(parsed.pathname)) {
    const userId = Number(parsed.query.userId);
    const allowed = db.allowedUserIds.includes(userId);
    respondJson(200, { allowed, userId });
    return;
  }

  if (req.method === 'GET' && parsed.pathname === '/allowed-users') {
    respondJson(200, db);
    return;
  }

  if (req.method === 'POST' && parsed.pathname === '/allowed-users') {
    parseJsonBody(req, (err, body) => {
      if (err || typeof body.userId !== 'number') {
        respondJson(400, { error: 'Invalid body, expected { userId: number }' });
        return;
      }

      if (!db.allowedUserIds.includes(body.userId)) {
        db.allowedUserIds.push(body.userId);
        saveDatabase(db);
      }
      respondJson(200, { success: true, allowedUserIds: db.allowedUserIds });
    });
    return;
  }

  if (req.method === 'DELETE' && parsed.pathname.startsWith('/allowed-users/')) {
    const idText = parsed.pathname.split('/').pop();
    const userId = Number(idText);
    if (Number.isNaN(userId)) {
      respondJson(400, { error: 'Invalid user id' });
      return;
    }
    db.allowedUserIds = db.allowedUserIds.filter(id => id !== userId);
    saveDatabase(db);
    respondJson(200, { success: true, allowedUserIds: db.allowedUserIds });
    return;
  }

  if (req.method === 'GET' && parsed.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Roblox API is running. Use GET /check-user?userId=... or POST /allowed-users');
    return;
  }

  respondJson(404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Roblox API listening on http://localhost:${PORT}`);
});
