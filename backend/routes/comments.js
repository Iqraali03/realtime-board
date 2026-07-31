const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// Helper: verify user has access to the board that owns this card
async function getCardBoardInfo(cardId, userId) {
  const result = await pool.query(
    `SELECT bm.*, col.board_id FROM board_members bm
     JOIN columns col ON col.board_id = bm.board_id
     JOIN cards c ON c.column_id = col.id
     WHERE c.id = $1 AND bm.user_id = $2 AND bm.status = 'accepted'`,
    [cardId, userId]
  );
  return result.rows[0] || null;
}

// GET all comments for a card
router.get('/card/:cardId', async (req, res) => {
  const { cardId } = req.params;
  const userId = req.user.userId;

  const access = await getCardBoardInfo(cardId, userId);
  if (!access) return res.status(403).json({ error: 'Access denied' });

  try {
    const result = await pool.query(
      `SELECT c.*, u.name as user_name FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.card_id = $1
       ORDER BY c.created_at ASC`,
      [cardId]
    );
    res.json({ success: true, comments: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// CREATE a comment
router.post('/', async (req, res) => {
  const { card_id, content } = req.body;
  const userId = req.user.userId;

  if (!card_id || !content) {
    return res.status(400).json({ error: 'card_id and content are required' });
  }

  const access = await getCardBoardInfo(card_id, userId);
  if (!access) return res.status(403).json({ error: 'Access denied' });

  try {
    const result = await pool.query(
      `INSERT INTO comments (card_id, user_id, content)
       VALUES ($1, $2, $3) RETURNING *`,
      [card_id, userId, content]
    );

    // Attach the commenter's name before broadcasting/returning
    const userResult = await pool.query('SELECT name FROM users WHERE id = $1', [userId]);
    const comment = { ...result.rows[0], user_name: userResult.rows[0].name };

    const io = req.app.get('io');
    io.to(`board-${access.board_id}`).emit('comment-created', comment);

    res.status(201).json({ success: true, comment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE a comment (only the author can delete their own)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const comment = await pool.query(
      `SELECT co.*, col.board_id FROM comments co
       JOIN cards c ON c.id = co.card_id
       JOIN columns col ON col.id = c.column_id
       WHERE co.id = $1`,
      [id]
    );
    if (comment.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }
    if (comment.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }

    await pool.query('DELETE FROM comments WHERE id = $1', [id]);

    const io = req.app.get('io');
    io.to(`board-${comment.rows[0].board_id}`).emit('comment-deleted', {
     id: parseInt(id),
     card_id: comment.rows[0].card_id,
    });

    res.json({ success: true, message: 'Comment deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;