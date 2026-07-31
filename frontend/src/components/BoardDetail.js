import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import socket from '../socket';
import CardModal from './CardModal';

const columnStyles = {
  0: { bg: '#F1E6D3', border: '#E4D3B0', text: '#5B4A32' },
  1: { bg: '#DCE6DE', border: '#C3D2C6', text: '#2C3E3A' },
  2: { bg: '#EADCE0', border: '#DBC1C9', text: '#5B3040' },
};

function BoardDetail() {
  const { id } = useParams();
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [activeColumnId, setActiveColumnId] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [inviting, setInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);
  const [commentCounts, setCommentCounts] = useState({});

  useEffect(() => {
    fetchBoard();
    const storedUser = JSON.parse(localStorage.getItem('user'));
    socket.emit('join-board', { boardId: id, userName: storedUser?.name });

    socket.on('card-created', (card) => {
      setCards((prev) => [...prev, card]);
    });
    socket.on('card-updated', (updatedCard) => {
      setCards((prev) => prev.map((c) => (c.id === updatedCard.id ? updatedCard : c)));
    });
    socket.on('card-deleted', ({ id: deletedId }) => {
      setCards((prev) => prev.filter((c) => c.id !== deletedId));
    });
    socket.on('comment-created', (comment) => {
      setCards((prev) =>
          prev.map((c) =>
          c.id === comment.card_id
          ? { ...c, comment_count: (c.comment_count || 0) + 1 }
          : c
        )
      );
    });
    socket.on('comment-deleted', ({ card_id }) => {
       setCards((prev) =>
        prev.map((c) =>
          c.id === card_id
          ? { ...c, comment_count: Math.max((c.comment_count || 1) - 1, 0) }
          : c
        )
      );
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
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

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
      setInviteMessage(`Invited ${inviteEmail}`);
      setInviteEmail('');
    } catch (err) {
      setInviteMessage(err.response?.data?.error || 'Failed to invite');
    }
  };

  if (loading) return <p className="text-[#8A7860]">Loading board...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-serif text-2xl text-clay-700">{board?.name}</h2>

        <div className="flex items-center gap-2">
          {onlineUsers.map((name, i) => (
            <span
              key={i}
              className="bg-[#D9E3DC] text-[#2C3E3A] text-xs font-medium px-3 py-1 rounded-full"
            >
              {name}
            </span>
          ))}

          {inviting ? (
            <form
              onSubmit={handleInvite}
              className="flex items-center bg-[#FFFDF8] border border-[#DDCBA8] rounded-full pl-4 pr-1.5 py-1 shadow-sm"
            >
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite by email"
                autoFocus
                required
                className="bg-transparent border-none outline-none text-sm text-clay-700 w-40"
                onBlur={() => {
                  if (!inviteEmail) setInviting(false);
                }}
              />
              <button
                type="submit"
                className="bg-clay-600 hover:bg-[#2C3E3A] text-cream text-xs font-medium px-3 py-1.5 rounded-full transition"
              >
                Invite
              </button>
            </form>
          ) : (
            <button
              onClick={() => setInviting(true)}
              className="w-8 h-8 rounded-full bg-clay-100 hover:bg-[#D9C6A3] text-[#5B4A32] text-sm flex items-center justify-center transition"
              aria-label="Invite someone"
            >
              +
            </button>
          )}
        </div>
      </div>
      {inviteMessage && (
        <p className="text-xs text-[#8A7860] mb-4 text-right">{inviteMessage}</p>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map((col, colIndex) => {
            const style = columnStyles[colIndex % 3];
            return (
              <Droppable droppableId={String(col.id)} key={col.id}>
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="rounded-2xl p-4"
                    style={{ backgroundColor: style.bg, border: `1px solid ${style.border}` }}
                  >
                    <h3 className="font-serif text-base mb-3" style={{ color: style.text }}>
                      {col.name}
                    </h3>

                    <div className="space-y-2 mb-3 min-h-[20px]">
                      {cards
                        .filter((c) => c.column_id === col.id)
                        .sort((a, b) => a.position - b.position)
                        .map((card, index) => (
                          <Draggable key={card.id} draggableId={String(card.id)} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`bg-[#FFFDF8] border border-[#F0E5CE] rounded-xl p-3 flex items-center justify-between ${
                                  snapshot.isDragging ? 'shadow-lg' : 'shadow-sm'
                                }`}
                                 >
                                <span
                                    className="text-sm text-clay-700 cursor-pointer flex-1 flex items-center gap-2"
                                    onClick={() => setSelectedCard(card)}
                                  >
                                      {card.title}
                                      {card.comment_count > 0 && (
                                      <span className="text-xs bg-[#EFD9B8] text-[#7A4E1D] px-2 py-0.5 rounded-full">
                                          💬 {card.comment_count}
                                      </span>
                                     )}
                                  </span>
                                <button
                                  onClick={() => handleDeleteCard(card.id)}
                                  className="text-[#B25B4A] hover:text-[#8C4436] text-xs font-medium"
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
                          className="border border-[#DDCBA8] rounded-lg px-2 py-1 text-sm bg-[#FFFDF8] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="bg-clay-600 hover:bg-[#2C3E3A] text-cream text-xs font-medium px-3 py-1 rounded-full transition"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveColumnId(null)}
                            className="text-xs"
                            style={{ color: style.text }}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        onClick={() => setActiveColumnId(col.id)}
                        className="text-sm hover:underline"
                        style={{ color: style.text }}
                      >
                        + Add card
                      </button>
                    )}
                  </div>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>

      {selectedCard && (
        <CardModal card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}
    </div>
  );
}

export default BoardDetail;