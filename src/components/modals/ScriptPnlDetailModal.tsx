import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import UserWisePnlSummary from '../../pages/reports/UserWisePnlSummary';

interface ScriptPnlDetailModalProps {
  isOpen: boolean;
  scriptToken: number;
  scriptDescription: string;
  onClose: () => void;
  fromDate?: string;
  toDate?: string;
  exchange?: string;
  username?: string;
  userId?: number;
  symbolToken?: number;
}

const ScriptPnlDetailModal: React.FC<ScriptPnlDetailModalProps> = ({
  isOpen,
  scriptToken,
  scriptDescription,
  onClose,
  fromDate,
  toDate,
  exchange,
  username,
  userId,
  symbolToken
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
        <UserWisePnlSummary
          scriptToken={scriptToken}
          scriptDescription={scriptDescription}
          isModal={true}
          onClose={onClose}
          fromDate={fromDate}
          toDate={toDate}
          exchange={exchange}
          username={username}
          userId={userId}
          symbolToken={symbolToken}
        />
      </div>
    </div>,
    document.body
  );
};

export default ScriptPnlDetailModal;
