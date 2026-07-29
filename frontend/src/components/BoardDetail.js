import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import socket from '../socket';
import CardModal from './CardModal';

function BoardDetail() {
  const { id } = useParams();
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [activeColumnId, setActiveColumnId] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);

  useEffect(() => {
    fetchBoard();
    const storedUser = JSON.parse(localStorage.getItem('user'));
    socket.emit('join-board', { boardId: id, userName: storedUser?.name });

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

    socket.on('presence-update', (users) => {
      setOnlineUsers(users);
    });

    return () => {
      socket.off('card-created');
      socket.off('card-updated');
      socket.off('card-deleted');
      socket.off('presence-update');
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
    } catch (err) {
      console.error('Failed to delete card');
    }
  };

  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const cardId = parseInt(draggableId);
    const newColumnId = parseInt(destination.droppableId);

    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId ? { ...c, column_id: newColumnId, position: destination.index } : c
      )
    );

    const token = localStorage.getItem('token');
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/cards/${cardId}`,
        { column_id: newColumnId, position: destination.index },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error('Failed to move card');
      fetchBoard();
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteMessage('');
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/boards/${id}/invite`,
        { email: inviteEmail },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setInviteMessage(`Invited ${inviteEmail} successfully!`);
      setInviteEmail('');
    } catch (err) {
      setInviteMessage(err.response?.data?.error || 'Failed to invite');
    }
  };

  if (loading) return <p className="text-stone-600">Loading board...</p>;

  return (
    <div>
      <h2 className="text-xl font-semibold text-stone-800 mb-6">{board?.name}</h2>

      <div className="flex items-center gap-2 mb-4">
        <span className="text-xs text-stone-500">Online:</span>
        {onlineUsers.map((name, i) => (
          <span
            key={i}
            className="bg-green-100 text-green-800 text-xs font-medium px-2 py-1 rounded-full"
          >
            {name}
          </span>
        ))}
      </div>

      <form onSubmit={handleInvite} className="flex gap-2 mb-6">
        <input
          type="email"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          placeholder="Invite by email"
          required
          className="flex-1 max-w-xs border border-stone-300 rounded-md px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-700"
        />
        <button
          type="submit"
          className="bg-green-800 hover:bg-green-900 text-white text-sm font-medium px-4 py-2 rounded-md transition"
        >
          Invite
        </button>
      </form>
      {inviteMessage && (
        <p className="text-sm text-stone-600 mb-4">{inviteMessage}</p>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map((col) => (
            <Droppable droppableId={String(col.id)} key={col.id}>
              {(provided) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="bg-stone-50 border border-stone-200 rounded-lg p-4"
                >
                  <h3 className="font-semibold text-stone-700 mb-3">{col.name}</h3>

                  <div className="space-y-2 mb-3 min-h-[20px]">
                    {cards
                      .filter((c) => c.column_id === col.id)
                      .sort((a, b) => a.position - b.position)
                      .map((card, index) => (
                        <Draggable
                          key={card.id}
                          draggableId={String(card.id)}
                          index={index}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`bg-white border border-stone-200 rounded-md p-3 flex items-center justify-between ${
                                snapshot.isDragging ? 'shadow-lg' : ''
                              }`}
                            >
                              <span
                                className="text-sm text-stone-800 cursor-pointer flex-1"
                                onClick={() => setSelectedCard(card)}
                              >
                                {card.title}
                              </span>
                              <button
                                onClick={() => handleDeleteCard(card.id)}
                                className="text-red-700 hover:text-red-900 text-xs font-medium"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </Draggable>
                      ))}
                    {provided.placeholder}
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
              )}
            </Droppable>
          ))}
        </div>
      </DragDropContext>

      {selectedCard && (
        <CardModal card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}
    </div>
  );
}

export default BoardDetail;