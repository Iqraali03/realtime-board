const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();
const pool = require('./db');
const authRoutes = require('./routes/auth');
const boardRoutes = require('./routes/boards');
const cardRoutes = require('./routes/cards');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.set('io', io);

// Track who's in each board room: { boardId: { socketId: userName } }
const boardPresence = {};

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join-board', ({ boardId, userName }) => {
    socket.join(`board-${boardId}`);
    socket.data.boardId = boardId;
    socket.data.userName = userName;

    if (!boardPresence[boardId]) boardPresence[boardId] = {};
    boardPresence[boardId][socket.id] = userName;

    const uniqueNames = [...new Set(Object.values(boardPresence[boardId]))];
    io.to(`board-${boardId}`).emit('presence-update', uniqueNames);
  });

  socket.on('disconnect', () => {
    const { boardId } = socket.data;
    if (boardId && boardPresence[boardId]) {
      delete boardPresence[boardId][socket.id];
      const uniqueNames = [...new Set(Object.values(boardPresence[boardId]))];
      io.to(`board-${boardId}`).emit('presence-update', uniqueNames);
    }
    console.log('User disconnected:', socket.id);
  });
});

app.get('/', (req, res) => {
  res.send('Backend is running!');
});

app.get('/test-db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ success: true, time: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/boards', boardRoutes);
app.use('/api/cards', cardRoutes);

const PORT = 5000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

const commentRoutes = require('./routes/comments');
app.use('/api/comments', commentRoutes);