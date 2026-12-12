const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const compression = require('compression');
const express = require('express');
const path = require('path');
const { WebSocketServer } = require('ws');
const net = require('net');
const crypto = require('crypto');

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.DEPLOY_RUN_PORT || '5000', 10);
const app = next({ dev });
const handle = app.getRequestHandler();

// WebSocket proxy for Minecraft server connections
const sockets = {};

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

app.prepare().then(() => {
  const expressApp = express();
  expressApp.use(compression());

  // Minecraft static files
  expressApp.use('/minecraft-game', express.static(path.join(__dirname, 'public/minecraft')));

  // WebSocket proxy API endpoint
  expressApp.post('/api/vm/net/connect', express.json(), (req, res) => {
    const { host, port: targetPort } = req.body;

    if (!host || !targetPort) {
      res.status(400).json({ code: 400, error: 'No host and port specified' });
      return;
    }

    const socket = net.connect({ host, port: parseInt(targetPort, 10) }, () => {
      const token = generateToken();
      sockets[token] = socket;

      socket.on('end', () => {
        delete sockets[token];
      });

      socket.on('error', () => {
        delete sockets[token];
      });

      console.log(`Connected to ${host}:${targetPort} (${token})`);

      res.json({
        token,
        remote: socket.address()
      });
    });

    socket.on('error', (err) => {
      if (!res.headersSent) {
        res.status(502).json({
          code: 502,
          error: `Socket error: ${err.code}`,
          details: err
        });
      }
    });
  });

  // Next.js request handler (catch-all)
  expressApp.use((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const server = createServer(expressApp);

  // WebSocket server for proxying data between browser and Minecraft server
  const wss = new WebSocketServer({ server, path: '/api/vm/net/socket' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const token = url.searchParams.get('token');

    if (!token || !sockets[token]) {
      console.warn(`Unknown TCP connection with token "${token}"`);
      ws.close();
      return;
    }

    const socket = sockets[token];
    console.log(`Forwarding socket with token ${token}`);

    // Forward data from WebSocket to TCP socket
    ws.on('message', (data) => {
      if (socket.writable) {
        socket.write(data);
      }
    });

    // Forward data from TCP socket to WebSocket
    socket.on('data', (data) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(data);
      }
    });

    socket.on('close', () => {
      ws.close();
    });

    ws.on('close', () => {
      socket.end();
    });

    ws.on('error', () => {
      socket.end();
    });
  });

  server.listen(port, '0.0.0.0', (err) => {
    if (err) throw err;
    console.log(`> Ready on http://0.0.0.0:${port}`);
    console.log(`> Minecraft WebSocket proxy enabled`);
  });
});
