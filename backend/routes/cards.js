const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// Helper: verify user is a member of the board that owns this column,
// and return the board_id while we're at it (saves a second query later)
async function getColumnBoardInfo(columnId, userId) {
  const result = await pool.query(
    `SELECT bm.* , col.board_id FROM board_members bm
     JOIN columns col ON col.board_id = bm.board_id
     WHERE col.id = $1 AND bm.user_id = $2`,
    [columnId, userId]
  );
  return result.rows[0] || null; // null if no access
}

// CREATE a card
router.post('/', async (req, res) => {
  const { column_id, title, description, due_date } = req.body;
  const userId = req.user.userId;

  if (!column_id || !title) {
    return res.status(400).json({ error: 'column_id and title are required' });
  }

  const access = await getColumnBoardInfo(column_id, userId);
  if (!access) return res.status(403).json({ error: 'Access denied' });

  try {
    const posResult = await pool.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM cards WHERE column_id = $1',
      [column_id]
    );
    const position = posResult.rows[0].next_position;

    const result = await pool.query(
      `INSERT INTO cards (column_id, title, description, due_date, position, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [column_id, title, description, due_date, position, userId]
    );

    const card = result.rows[0];

    // Broadcast to everyone else viewing this board
    const io = req.app.get('io');
    io.to(`board-${access.board_id}`).emit('card-created', card);

    res.status(201).json({ success: true, card });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// UPDATE a card (edit details, or move to a different column/position)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, due_date, column_id, position } = req.body;
  const userId = req.user.userId;

  try {
    const cardCheck = await pool.query(
      `SELECT c.*, col.board_id FROM cards c
       JOIN columns col ON c.column_id = col.id
       WHERE c.id = $1`,
      [id]
    );
    if (cardCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const access = await getColumnBoardInfo(cardCheck.rows[0].column_id, userId);
    if (!access) return res.status(403).json({ error: 'Access denied' });

    const result = await pool.query(
      `UPDATE cards
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           due_date = COALESCE($3, due_date),
           column_id = COALESCE($4, column_id),
           position = COALESCE($5, position)
       WHERE id = $6
       RETURNING *`,
      [title, description, due_date, column_id, position, id]
    );

    const card = result.rows[0];

    const io = req.app.get('io');
    io.to(`board-${access.board_id}`).emit('card-updated', card);

    res.json({ success: true, card });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE a card
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const cardCheck = await pool.query(
      `SELECT c.*, col.board_id FROM cards c
       JOIN columns col ON c.column_id = col.id
       WHERE c.id = $1`,
      [id]
    );
    if (cardCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const access = await getColumnBoardInfo(cardCheck.rows[0].column_id, userId);
    if (!access) return res.status(403).json({ error: 'Access denied' });

    await pool.query('DELETE FROM cards WHERE id = $1', [id]);

    const io = req.app.get('io');
    io.to(`board-${access.board_id}`).emit('card-deleted', { id: parseInt(id) });

    res.json({ success: true, message: 'Card deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;