import React, { ChangeEvent } from 'react';
import { FileText, Clipboard, Trash2 } from 'lucide-react';
import { MaterialQuantities } from '../utils/parser';

interface TextInputParserProps {
  text: string;
  onTextChange: (text: string) => void;
  detectedQuantities: MaterialQuantities;
  onClear: () => void;
}

export const TextInputParser: React.FC<TextInputParserProps> = ({
  text,
  onTextChange,
  detectedQuantities,
  onClear,
}) => {
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    onTextChange(e.target.value);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) {
        onTextChange(clipboardText);
      }
    } catch (err) {
      console.error('Failed to read clipboard contents: ', err);
    }
  };

  const hasDetection =
    detectedQuantities.gypsum > 0 ||
    detectedQuantities.wood > 0 ||
    detectedQuantities.plywood > 0 ||
    detectedQuantities.insulation > 0 ||
    detectedQuantities.doorLeaf > 0 ||
    detectedQuantities.doorFrame > 0;

  return (
    <div className="glass-card parser-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={20} style={{ color: 'var(--color-primary)' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 600 }}>양중 자재 입력하기</h2>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={handlePasteFromClipboard}
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
            title="클립보드에서 붙여넣기"
          >
            <Clipboard size={14} />
            <span>붙여넣기</span>
          </button>
          {text && (
            <button
              onClick={onClear}
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', borderColor: '#ef4444', color: '#ef4444' }}
              title="텍스트 비우기"
            >
              <Trash2 size={14} />
              <span>비우기</span>
            </button>
          )}
        </div>
      </div>

      <textarea
        value={text}
        onChange={handleChange}
        placeholder="필요한 자재를 여기에 입력하거나 메세지를 붙여넣으세요.&#10;예시) 석고 100장, 각재 20단, 합판 15장"
        rows={4}
        style={{
          resize: 'vertical',
          minHeight: '100px',
          lineHeight: '1.6',
          fontSize: '14px',
        }}
      />

      {hasDetection ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>
            자동 감지된 자재 수량:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {detectedQuantities.gypsum > 0 && (
              <span className="material-tag gypsum-tag">
                석고 <strong>{detectedQuantities.gypsum}장</strong>
              </span>
            )}
            {detectedQuantities.wood > 0 && (
              <span className="material-tag wood-tag">
                각재 <strong>{detectedQuantities.wood}단</strong>
              </span>
            )}
            {detectedQuantities.plywood > 0 && (
              <span className="material-tag plywood-tag">
                합판 <strong>{detectedQuantities.plywood}장</strong>
              </span>
            )}
            {detectedQuantities.insulation > 0 && (
              <span className="material-tag insulation-tag">
                단열재 <strong>{detectedQuantities.insulation}장</strong>
              </span>
            )}
            {detectedQuantities.doorLeaf > 0 && (
              <span className="material-tag door-leaf-tag">
                문짝 <strong>{detectedQuantities.doorLeaf}짝</strong>
              </span>
            )}
            {detectedQuantities.doorFrame > 0 && (
              <span className="material-tag door-frame-tag">
                문틀 <strong>{detectedQuantities.doorFrame}틀</strong>
              </span>
            )}
          </div>
        </div>
      ) : text ? (
        <div style={{ fontSize: '12px', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          ⚠️ 감지된 자재가 없습니다. 올바른 형식으로 입력했는지 확인해주세요.
        </div>
      ) : (
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          💡 텍스트 입력 시 자재 종류와 숫자를 인식하여 수량이 실시간으로 반영됩니다.
        </div>
      )}

      {/* Styled Tags CSS */}
      <style>{`
        .material-tag {
          padding: 6px 12px;
          border-radius: var(--border-radius-sm);
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 4px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid var(--border-card);
        }
        .gypsum-tag {
          border-left: 4px solid #3b82f6;
          background: rgba(59, 130, 246, 0.08);
        }
        .wood-tag {
          border-left: 4px solid #eab308;
          background: rgba(234, 179, 8, 0.08);
        }
        .plywood-tag {
          border-left: 4px solid #ec4899;
          background: rgba(236, 72, 153, 0.08);
        }
        .insulation-tag {
          border-left: 4px solid #10b981;
          background: rgba(16, 185, 129, 0.08);
        }
        .door-leaf-tag {
          border-left: 4px solid #8b5cf6;
          background: rgba(139, 92, 246, 0.08);
        }
        .door-frame-tag {
          border-left: 4px solid #06b6d4;
          background: rgba(6, 182, 212, 0.08);
        }
      `}</style>
    </div>
  );
};
