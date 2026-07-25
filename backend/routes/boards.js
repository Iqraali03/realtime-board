const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// CREATE a new board (creator becomes owner + member)
router.post('/', async (req, res) => {
  const { name } = req.body;
  const userId = req.user.userId;

  if (!name) return res.status(400).json({ error: 'Board name is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const boardResult = await client.query(
      'INSERT INTO boards (name, owner_id) VALUES ($1, $2) RETURNING *',
      [name, userId]
    );
    const board = boardResult.rows[0];

    await client.query(
      'INSERT INTO board_members (board_id, user_id, role) VALUES ($1, $2, $3)',
      [board.id, userId, 'owner']
    );

    // Create default columns
    const defaultColumns = ['To Do', 'In Progress', 'Done'];
    for (let i = 0; i < defaultColumns.length; i++) {
      await client.query(
        'INSERT INTO columns (board_id, name, position) VALUES ($1, $2, $3)',
        [board.id, defaultColumns[i], i]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ success: true, board });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// GET all boards the user is a member of
router.get('/', async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      `SELECT b.* FROM boards b
       JOIN board_members bm ON b.id = bm.board_id
       WHERE bm.user_id = $1
       ORDER BY b.created_at DESC`,
      [userId]
    );
    res.json({ success: true, boards: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET a single board with its columns and cards
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    // Check membership first
    const memberCheck = await pool.query(
      'SELECT * FROM board_members WHERE board_id = $1 AND user_id = $2',
      [id, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this board' });
    }

    const board = await pool.query('SELECT * FROM boards WHERE id = $1', [id]);
    const columns = await pool.query(
      'SELECT * FROM columns WHERE board_id = $1 ORDER BY position',
      [id]
    );
    const cards = await pool.query(
      `SELECT c.* FROM cards c
       JOIN columns col ON c.column_id = col.id
       WHERE col.board_id = $1
       ORDER BY c.position`,
      [id]
    );

    res.json({
      success: true,
      board: board.rows[0],
      columns: columns.rows,
      cards: cards.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;