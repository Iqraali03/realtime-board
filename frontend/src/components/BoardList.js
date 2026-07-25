import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function BoardList() {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newBoardName, setNewBoardName] = useState('');
  const [selectedBoard, setSelectedBoard] = useState(null);
  const navigate = useNavigate();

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

  if (loading) return <p className="text-stone-600">Loading boards...</p>;

  return (
    <div>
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
          {boards.map((board) => (
           <div
              key={board.id}
              onClick={() => navigate(`/board/${board.id}`)}
              className="bg-white border border-stone-200 rounded-lg p-4 cursor-pointer hover:shadow-md transition"
             >
             <p className="font-semibold text-stone-800">{board.name}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default BoardList;