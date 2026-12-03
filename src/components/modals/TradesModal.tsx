import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import TradesPage from '../../pages/trading/Trades';

interface TradesModalProps {
  isOpen: boolean;
  onClose: () => void;
  token?: number;
  symbol?: string;
  exchange?: string;
  username?: string;
  userId?: string;
  fromDate?: string;
  toDate?: string;
  isModalMode?: boolean;
}

const TradesModal: React.FC<TradesModalProps> = ({
  isOpen,
  onClose,
  token,
  symbol,
  exchange,
  username,
  userId,
  fromDate,
  toDate
}) => {


  if (!isOpen) return null;

  return createPortal(
    <div 
      className="fixed inset-0 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md z-50"
      onClick={onClose}
    >
      <div 
        className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl flex flex-col border border-gray-200/50 dark:border-slate-700/50 overflow-hidden"
        style={{ width: '98vw', height: '90vh', maxWidth: '1600px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with close button */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200/50 dark:border-slate-700/50 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-slate-700 dark:to-slate-800 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-white">
              {symbol || 'Trades'} {username ? `- ${username}` : ''}
            </h2>
            {exchange && <p className="text-xs text-slate-600 dark:text-slate-400">{exchange}</p>}
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition"
            title="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {console.log('🎯 [TradesModal] Passing props to TradesPage:', { token, symbol, exchange, userId, username, fromDate, toDate })}
          <TradesPage
            token={token}
            symbol={symbol}
            exchange={exchange}
            username={username}
            userId={userId}
            fromDate={fromDate}
            toDate={toDate}
            hideCheckboxes={true}
            isModalMode={true}
          />
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TradesModal;
