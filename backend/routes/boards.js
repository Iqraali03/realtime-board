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
      'INSERT INTO board_members (board_id, user_id, role, status) VALUES ($1, $2, $3, $4)',
      [board.id, userId, 'owner', 'accepted']
    );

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

// GET all boards the user is an ACCEPTED member of
router.get('/', async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      `SELECT b.* FROM boards b
       JOIN board_members bm ON b.id = bm.board_id
       WHERE bm.user_id = $1 AND bm.status = 'accepted'
       ORDER BY b.created_at DESC`,
      [userId]
    );
    res.json({ success: true, boards: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET pending invites for the logged-in user
// IMPORTANT: this must come BEFORE router.get('/:id', ...) below
router.get('/invites/pending', async (req, res) => {
  const userId = req.user.userId;
  try {
    const result = await pool.query(
      `SELECT bm.board_id, b.name as board_name, u.name as invited_by
       FROM board_members bm
       JOIN boards b ON b.id = bm.board_id
       JOIN users u ON u.id = b.owner_id
       WHERE bm.user_id = $1 AND bm.status = 'pending'`,
      [userId]
    );
    res.json({ success: true, invites: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// RESPOND to an invite (accept or reject)
// IMPORTANT: this must also come BEFORE router.get('/:id', ...) below
router.post('/:id/respond-invite', async (req, res) => {
  const { id } = req.params;
  const { accept } = req.body;
  const userId = req.user.userId;

  try {
    const invite = await pool.query(
      'SELECT * FROM board_members WHERE board_id = $1 AND user_id = $2 AND status = $3',
      [id, userId, 'pending']
    );
    if (invite.rows.length === 0) {
      return res.status(404).json({ error: 'No pending invite found' });
    }

    if (accept) {
      await pool.query(
        'UPDATE board_members SET status = $1 WHERE board_id = $2 AND user_id = $3',
        ['accepted', id, userId]
      );
      res.json({ success: true, message: 'Invite accepted' });
    } else {
      await pool.query(
        'DELETE FROM board_members WHERE board_id = $1 AND user_id = $2',
        [id, userId]
      );
      res.json({ success: true, message: 'Invite rejected' });
    }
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
    const memberCheck = await pool.query(
      'SELECT * FROM board_members WHERE board_id = $1 AND user_id = $2 AND status = $3',
      [id, userId, 'accepted']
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
      `SELECT c.*, COUNT(co.id)::int as comment_count
      FROM cards c
      JOIN columns col ON c.column_id = col.id
      LEFT JOIN comments co ON co.card_id = c.id
      WHERE col.board_id = $1
      GROUP BY c.id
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

// UPDATE (rename) a board
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  const userId = req.user.userId;

  try {
    const board = await pool.query('SELECT * FROM boards WHERE id = $1', [id]);
    if (board.rows.length === 0) {
      return res.status(404).json({ error: 'Board not found' });
    }
    if (board.rows[0].owner_id !== userId) {
      return res.status(403).json({ error: 'Only the owner can rename this board' });
    }

    const result = await pool.query(
      'UPDATE boards SET name = COALESCE($1, name) WHERE id = $2 RETURNING *',
      [name, id]
    );
    res.json({ success: true, board: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE a board (owner only)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const board = await pool.query('SELECT * FROM boards WHERE id = $1', [id]);
    if (board.rows.length === 0) {
      return res.status(404).json({ error: 'Board not found' });
    }
    if (board.rows[0].owner_id !== userId) {
      return res.status(403).json({ error: 'Only the owner can delete this board' });
    }

    await pool.query('DELETE FROM boards WHERE id = $1', [id]);
    res.json({ success: true, message: 'Board deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// LEAVE a board (any member except owner)
router.post('/:id/leave', async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const board = await pool.query('SELECT * FROM boards WHERE id = $1', [id]);
    if (board.rows.length === 0) {
      return res.status(404).json({ error: 'Board not found' });
    }
    if (board.rows[0].owner_id === userId) {
      return res.status(400).json({ error: 'Owner cannot leave their own board. Delete it instead.' });
    }

    await pool.query(
      'DELETE FROM board_members WHERE board_id = $1 AND user_id = $2',
      [id, userId]
    );
    res.json({ success: true, message: 'Left the board' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// INVITE a user to a board by email (creates a PENDING membership)
router.post('/:id/invite', async (req, res) => {
  const { id } = req.params;
  const { email } = req.body;
  const userId = req.user.userId;

  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const memberCheck = await pool.query(
      'SELECT * FROM board_members WHERE board_id = $1 AND user_id = $2 AND status = $3',
      [id, userId, 'accepted']
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this board' });
    }

    const userResult = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'No user found with that email' });
    }
    const invitedUserId = userResult.rows[0].id;

    const alreadyMember = await pool.query(
      'SELECT * FROM board_members WHERE board_id = $1 AND user_id = $2',
      [id, invitedUserId]
    );
    if (alreadyMember.rows.length > 0) {
      return res.status(400).json({ error: 'User is already a member or already invited' });
    }

    await pool.query(
      'INSERT INTO board_members (board_id, user_id, role, status) VALUES ($1, $2, $3, $4)',
      [id, invitedUserId, 'member', 'pending']
    );

    res.status(201).json({ success: true, message: 'User invited successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;