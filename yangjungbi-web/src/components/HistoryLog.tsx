import React from 'react';
import { History, Calendar, Trash, RotateCcw } from 'lucide-react';
import { MaterialQuantities } from '../utils/parser';

export interface HistoryItem {
  id: string;
  timestamp: string;
  memo: string;
  quantities: MaterialQuantities;
  totalScore: number;
  priceRange: string;
  rawText?: string;
}

interface HistoryLogProps {
  history: HistoryItem[];
  onRestore: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryLog: React.FC<HistoryLogProps> = ({
  history,
  onRestore,
  onDelete,
  onClearAll,
}) => {
  if (history.length === 0) {
    return null;
  }

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return `${date.getMonth() + 1}/${date.getDate()} ${date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <History size={18} style={{ color: 'var(--color-primary)' }} />
          <h2 style={{ fontSize: '16px', fontWeight: 600 }}>최근 저장된 견적 내역</h2>
        </div>
        <button
          onClick={onClearAll}
          style={{
            background: 'none',
            border: 'none',
            color: '#ef4444',
            fontSize: '12px',
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          전체 삭제
        </button>
      </div>

      <div className="history-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '300px', overflowY: 'auto' }}>
        {history.map((item) => (
          <div key={item.id} className="history-item-row">
            {/* Left side: Memo and Date */}
            <div className="history-meta">
              <span className="history-memo">{item.memo}</span>
              <span className="history-date">
                <Calendar size={10} />
                {formatDate(item.timestamp)}
              </span>
            </div>

            {/* Middle: Materials overview */}
            <div className="history-summary">
              <span>석 {item.quantities.gypsum}</span>
              <span>각 {item.quantities.wood}</span>
              <span>합 {item.quantities.plywood}</span>
              <span>단 {item.quantities.insulation}</span>
              {item.quantities.doorLeaf > 0 && <span>문 {item.quantities.doorLeaf}</span>}
              {item.quantities.doorFrame > 0 && <span>틀 {item.quantities.doorFrame}</span>}
            </div>

            {/* Right side: Price and Action buttons */}
            <div className="history-actions">
              <span className="history-price">{item.priceRange}원</span>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => onRestore(item)}
                  className="btn-action-icon restore-btn"
                  title="값 불러오기"
                >
                  <RotateCcw size={12} />
                </button>
                <button
                  onClick={() => onDelete(item.id)}
                  className="btn-action-icon delete-btn"
                  title="삭제"
                >
                  <Trash size={12} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Styled CSS */}
      <style>{`
        .history-list::-webkit-scrollbar {
          width: 4px;
        }
        .history-item-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 12px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid var(--border-card);
          border-radius: var(--border-radius-sm);
          gap: 12px;
          transition: all 0.2s ease;
        }
        .history-item-row:hover {
          background: rgba(255, 255, 255, 0.05);
          border-color: rgba(var(--color-primary-base), 0.15);
        }
        .history-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 120px;
          max-width: 180px;
        }
        .history-memo {
          font-size: 13px;
          font-weight: 600;
          color: var(--text-main);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .history-date {
          font-size: 10px;
          color: var(--text-muted);
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .history-summary {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          color: var(--text-muted);
        }
        .history-summary span {
          background: rgba(0, 0, 0, 0.2);
          padding: 2px 6px;
          border-radius: 4px;
        }

        .history-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .history-price {
          font-size: 12px;
          font-weight: 700;
          color: var(--color-accent);
          white-space: nowrap;
        }
        .btn-action-icon {
          width: 24px;
          height: 24px;
          border-radius: 4px;
          border: 1px solid var(--input-border);
          background: var(--input-bg);
          color: var(--text-muted);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.1s ease;
        }
        .restore-btn:hover {
          border-color: var(--color-primary);
          color: var(--color-primary);
          background: var(--color-primary-light);
        }
        .delete-btn:hover {
          border-color: #ef4444;
          color: #ef4444;
          background: rgba(239, 68, 68, 0.1);
        }

        /* Responsive */
        @media (max-width: 640px) {
          .history-item-row {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }
          .history-meta {
            max-width: 100%;
          }
          .history-summary {
            justify-content: flex-start;
          }
          .history-actions {
            justify-content: space-between;
          }
        }
      `}</style>
    </div>
  );
};
