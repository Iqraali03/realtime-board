import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import PendingInvites from './PendingInvites';

function BoardList() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newBoardName, setNewBoardName] = useState('');
  const [editingBoardId, setEditingBoardId] = useState(null);
  const [editName, setEditName] = useState('');
  const navigate = useNavigate();

  const currentUserId = JSON.parse(localStorage.getItem('user'))?.id;

  useEffect(() => {
    fetchBoards();
  }, []);

  const fetchBoards = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/boards`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBoards(res.data.boards);
    } catch (err) {
      console.error('Failed to load boards');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBoard = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/boards`,
        { name: newBoardName },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBoards([res.data.board, ...boards]);
      setNewBoardName('');
    } catch (err) {
      console.error('Failed to create board');
    }
  };

  const handleRename = async (boardId) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(
        `${process.env.REACT_APP_API_URL}/api/boards/${boardId}`,
        { name: editName },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBoards(boards.map((b) => (b.id === boardId ? res.data.board : b)));
      setEditingBoardId(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to rename board');
    }
  };

  const handleDelete = async (boardId) => {
    if (!window.confirm('Delete this board permanently? This cannot be undone.')) return;
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/boards/${boardId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBoards(boards.filter((b) => b.id !== boardId));
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete board');
    }
  };

  const handleLeave = async (boardId) => {
    if (!window.confirm('Leave this board?')) return;
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/boards/${boardId}/leave`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBoards(boards.filter((b) => b.id !== boardId));
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to leave board');
    }
  };

  if (loading) return <p className="text-stone-600">Loading boards...</p>;
   
  return (
    <div>
      <PendingInvites onResponded={fetchBoards} />
      <form onSubmit={handleCreateBoard} className="flex gap-2 mb-6">
        <input
          type="text"
          value={newBoardName}
          onChange={(e) => setNewBoardName(e.target.value)}
          placeholder="New board name"
          required
          className="flex-1 border border-stone-300 rounded-md px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-700"
        />
        <button
          type="submit"
          className="bg-green-800 hover:bg-green-900 text-white font-medium px-4 py-2 rounded-md transition"
        >
          Create Board
        </button>
      </form>

      {boards.length === 0 ? (
        <p className="text-stone-500">No boards yet. Create one to get started!</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {boards.map((board) => {
            const isOwner = board.owner_id === currentUserId;
            return (
              <div
                key={board.id}
                className="bg-white border border-stone-200 rounded-lg p-4 hover:shadow-md transition"
              >
                {editingBoardId === board.id ? (
                  <div className="flex flex-col gap-2 mb-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                      className="border border-stone-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRename(board.id)}
                        className="text-xs bg-green-800 hover:bg-green-900 text-white px-2 py-1 rounded-md"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingBoardId(null)}
                        className="text-xs text-stone-500"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => navigate(`/board/${board.id}`)}
                    className="cursor-pointer mb-2"
                  >
                    <p className="font-semibold text-stone-800">{board.name}</p>
                    {isOwner && (
                      <span className="text-xs text-green-700">Owner</span>
                    )}
                  </div>
                )}

                <div className="flex gap-3 text-xs">
                  {isOwner ? (
                    <>
                      <button
                        onClick={() => {
                          setEditingBoardId(board.id);
                          setEditName(board.name);
                        }}
                        className="text-stone-500 hover:text-stone-700"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => handleDelete(board.id)}
                        className="text-red-700 hover:text-red-900"
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleLeave(board.id)}
                      className="text-red-700 hover:text-red-900"
                    >
                      Leave
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default BoardList;