import { useState, useEffect } from 'react';
import axios from 'axios';

function PendingInvites({ onResponded }) {
  const [invites, setInvites] = useState([]);

  useEffect(() => {
    fetchInvites();
  }, []);

  const fetchInvites = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/boards/invites/pending`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setInvites(res.data.invites);
    } catch (err) {
      console.error('Failed to load invites');
    }
  };

  const handleRespond = async (boardId, accept) => {
    const token = localStorage.getItem('token');
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/api/boards/${boardId}/respond-invite`,
        { accept },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setInvites(invites.filter((inv) => inv.board_id !== boardId));
      if (accept && onResponded) onResponded();
    } catch (err) {
      console.error('Failed to respond to invite');
    }
  };

  if (invites.length === 0) return null;

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
      <h3 className="text-sm font-semibold text-yellow-800 mb-3">
        Pending Invites
      </h3>
      <div className="space-y-2">
        {invites.map((invite) => (
          <div
            key={invite.board_id}
            className="flex items-center justify-between bg-white rounded-md px-3 py-2 border border-yellow-100"
          >
            <span className="text-sm text-stone-700">
              <strong>{invite.invited_by}</strong> invited you to{' '}
              <strong>{invite.board_name}</strong>
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => handleRespond(invite.board_id, true)}
                className="text-xs bg-green-800 hover:bg-green-900 text-white px-3 py-1 rounded-md"
              >
                Accept
              </button>
              <button
                onClick={() => handleRespond(invite.board_id, false)}
                className="text-xs bg-stone-200 hover:bg-stone-300 text-stone-700 px-3 py-1 rounded-md"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PendingInvites;