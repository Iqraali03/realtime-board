import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import PendingInvites from './PendingInvites';

function BoardList() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newBoardName, setNewBoardName] = useState('');
  const [creating, setCreating] = useState(false);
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
      setCreating(false);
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

  if (loading) return <p className="text-[#8A7860]">Loading boards...</p>;

  return (
    <div>
      <PendingInvites onResponded={fetchBoards} />

      <div className="flex justify-end mb-6">
        {creating ? (
          <form
            onSubmit={handleCreateBoard}
            className="flex items-center bg-[#FFFDF8] border border-[#DDCBA8] rounded-full pl-5 pr-1.5 py-1.5 shadow-sm w-full max-w-sm transition-all"
          >
            <input
              type="text"
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Name your new board..."
              autoFocus
              required
              className="flex-1 bg-transparent border-none outline-none text-sm text-clay-700"
              onBlur={() => {
                if (!newBoardName) setCreating(false);
              }}
            />
            <button
              type="submit"
              className="bg-clay-600 hover:bg-[#2C3E3A] text-cream text-sm font-medium px-4 py-2 rounded-full transition"
            >
              Create
            </button>
          </form>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="w-10 h-10 rounded-full bg-clay-600 hover:bg-[#2C3E3A] text-cream text-xl flex items-center justify-center transition"
            aria-label="Create new board"
          >
            +
          </button>
        )}
      </div>

      {boards.length === 0 ? (
        <p className="text-[#B3A17E]">No boards yet. Click + to create one.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {boards.map((board) => {
            const isOwner = board.owner_id === currentUserId;
            return (
              <div
                key={board.id}
                className="bg-[#FFFDF8] border border-[#F0E5CE] rounded-2xl p-4 shadow-sm hover:shadow-md transition"
              >
                {editingBoardId === board.id ? (
                  <div className="flex flex-col gap-2 mb-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                      className="border border-[#DDCBA8] rounded-md px-2 py-1 text-sm bg-cream focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRename(board.id)}
                        className="text-xs bg-clay-600 hover:bg-[#2C3E3A] text-cream px-3 py-1 rounded-full"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingBoardId(null)}
                        className="text-xs text-[#8A7860]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => navigate(`/board/${board.id}`)}
                    className="cursor-pointer mb-3"
                  >
                    <p className="font-serif text-lg text-clay-700 mb-1">{board.name}</p>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full ${
                        isOwner
                          ? 'bg-[#D9E3DC] text-[#2C3E3A]'
                          : 'bg-[#EFD9B8] text-[#7A4E1D]'
                      }`}
                    >
                      {isOwner ? 'Owner' : 'Member'}
                    </span>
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
                        className="text-[#8A7860] hover:text-clay-700"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => handleDelete(board.id)}
                        className="text-[#B25B4A] hover:text-[#8C4436]"
                      >
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleLeave(board.id)}
                      className="text-[#B25B4A] hover:text-[#8C4436]"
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