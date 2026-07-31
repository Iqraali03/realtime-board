import { useState, useEffect } from 'react';
import axios from 'axios';
import socket from '../socket';

function CardModal({ card, onClose }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComments();

    socket.on('comment-created', (comment) => {
      if (comment.card_id === card.id) {
        setComments((prev) => [...prev, comment]);
      }
    });

    socket.on('comment-deleted', ({ id }) => {
      setComments((prev) => prev.filter((c) => c.id !== id));
    });

    return () => {
      socket.off('comment-created');
      socket.off('comment-deleted');
    };
  }, [card.id]);

  const fetchComments = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/comments/card/${card.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setComments(res.data.comments);
    } catch (err) {
      console.error('Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/comments`,
        { card_id: card.id, content: newComment },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNewComment('');
    } catch (err) {
      console.error('Failed to add comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/comments/${commentId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error('Failed to delete comment');
    }
  };

  const currentUserId = JSON.parse(localStorage.getItem('user'))?.id;

  return (
    <div className="fixed inset-0 bg-[#2C3E3A]/40 flex items-center justify-center z-50 p-4">
      <div
        className="rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col shadow-xl"
        style={{
          backgroundColor: '#FBF4E8',
          backgroundImage: 'radial-gradient(#DDCBA8 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        <div className="flex items-center justify-between p-4 border-b border-[#E4D3B0]">
          <h3 className="font-serif text-lg text-clay-700">{card.title}</h3>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#FFFDF8] hover:bg-clay-100 text-[#8A7860] flex items-center justify-center text-lg leading-none transition"
          >
            &times;
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <p className="text-sm text-[#8A7860]">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-[#B3A17E]">No comments yet.</p>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="bg-[#FFFDF8] border border-[#F0E5CE] rounded-xl p-3"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-clay-700">
                    {comment.user_name}
                  </span>
                  {comment.user_id === currentUserId && (
                    <button
                      onClick={() => handleDeleteComment(comment.id)}
                      className="text-xs text-[#B25B4A] hover:text-[#8C4436]"
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="text-sm text-clay-700">{comment.content}</p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleAddComment}
          className="p-4 border-t border-[#E4D3B0] flex items-center bg-[#FFFDF8] rounded-b-2xl gap-2"
        >
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 border border-[#DDCBA8] rounded-full px-4 py-2 text-sm bg-cream focus:outline-none"
          />
          <button
            type="submit"
            className="bg-clay-600 hover:bg-[#2C3E3A] text-cream text-sm font-medium px-4 py-2 rounded-full transition"
          >
            Post
          </button>
        </form>
      </div>
    </div>
  );
}

export default CardModal;