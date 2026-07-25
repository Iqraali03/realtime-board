import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import socket from '../socket';

function BoardDetail() {
  const { id } = useParams();
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [activeColumnId, setActiveColumnId] = useState(null);

  useEffect(() => {
    fetchBoard();

    // Join this board's real-time room
    socket.emit('join-board', id);

    // Listen for live updates from other users
    socket.on('card-created', (card) => {
      setCards((prev) => [...prev, card]);
    });

    socket.on('card-updated', (updatedCard) => {
      setCards((prev) =>
        prev.map((c) => (c.id === updatedCard.id ? updatedCard : c))
      );
    });

    socket.on('card-deleted', ({ id: deletedId }) => {
      setCards((prev) => prev.filter((c) => c.id !== deletedId));
    });

    // Cleanup: stop listening when leaving this page
    return () => {
      socket.off('card-created');
      socket.off('card-updated');
      socket.off('card-deleted');
    };
  }, [id]);

  const fetchBoard = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/boards/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBoard(res.data.board);
      setColumns(res.data.columns);
      setCards(res.data.cards);
    } catch (err) {
      console.error('Failed to load board');
    } finally {
      setLoading(false);
    }
  };

  const handleAddCard = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/cards`,
        { column_id: activeColumnId, title: newCardTitle },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNewCardTitle('');
      setActiveColumnId(null);
      // Note: we don't manually add the card here — the socket 'card-created'
      // event will add it for us, including for the person who created it
    } catch (err) {
      console.error('Failed to add card');
    }
  };

  const handleDeleteCard = async (cardId) => {
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/cards/${cardId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      // Same here — the socket event handles removing it from state
    } catch (err) {
      console.error('Failed to delete card');
    }
  };

  if (loading) return <p className="text-stone-600">Loading board...</p>;

  return (
    <div>
      <h2 className="text-xl font-semibold text-stone-800 mb-6">{board?.name}</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {columns.map((col) => (
          <div key={col.id} className="bg-stone-50 border border-stone-200 rounded-lg p-4">
            <h3 className="font-semibold text-stone-700 mb-3">{col.name}</h3>

            <div className="space-y-2 mb-3">
              {cards
                .filter((c) => c.column_id === col.id)
                .map((card) => (
                  <div
                    key={card.id}
                    className="bg-white border border-stone-200 rounded-md p-3 flex items-center justify-between"
                  >
                    <span className="text-sm text-stone-800">{card.title}</span>
                    <button
                      onClick={() => handleDeleteCard(card.id)}
                      className="text-red-700 hover:text-red-900 text-xs font-medium"
                    >
                      Delete
                    </button>
                  </div>
                ))}
            </div>

            {activeColumnId === col.id ? (
              <form onSubmit={handleAddCard} className="flex flex-col gap-2">
                <input
                  type="text"
                  value={newCardTitle}
                  onChange={(e) => setNewCardTitle(e.target.value)}
                  autoFocus
                  className="border border-stone-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="bg-green-800 hover:bg-green-900 text-white text-xs font-medium px-3 py-1 rounded-md transition"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveColumnId(null)}
                    className="text-stone-500 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setActiveColumnId(col.id)}
                className="text-sm text-stone-500 hover:text-stone-700"
              >
                + Add card
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default BoardDetail;