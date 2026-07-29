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
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-lg w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-stone-200">
          <h3 className="font-semibold text-stone-800">{card.title}</h3>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <p className="text-sm text-stone-500">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-stone-500">No comments yet.</p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="bg-stone-50 rounded-md p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-stone-700">
                    {comment.user_name}
                  </span>
                  {comment.user_id === currentUserId && (
                    <button
                      onClick={() => handleDeleteComment(comment.id)}
                      className="text-xs text-red-700 hover:text-red-900"
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="text-sm text-stone-800">{comment.content}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddComment} className="p-4 border-t border-stone-200 flex gap-2">
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 border border-stone-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
          />
          <button
            type="submit"
            className="bg-green-800 hover:bg-green-900 text-white text-sm font-medium px-4 py-2 rounded-md transition"
          >
            Post
          </button>
        </form>
      </div>
    </div>
  );
}

export default CardModal;