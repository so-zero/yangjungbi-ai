import React, { useState } from 'react';
import { Share2, Check, BookmarkPlus } from 'lucide-react';
import { CalculationResult } from '../utils/parser';

interface PriceDisplayProps {
  result: CalculationResult;
  onSaveHistory: (memo: string) => void;
}

export const PriceDisplay: React.FC<PriceDisplayProps> = ({ result, onSaveHistory }) => {
  const [copied, setCopied] = useState(false);
  const [memo, setMemo] = useState('');
  const [showMemoInput, setShowMemoInput] = useState(false);
  const [saved, setSaved] = useState(false);

  const { quantities, price, priceRange } = result;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' })
      .format(val)
      .replace('₩', '₩ ');
  };

  const handleCopyKakao = () => {
    const textToCopy = `[양중비 자동 견적 결과]
■ 자재 내역
  - 석고: ${quantities.gypsum}장
  - 각재: ${quantities.wood}단
  - 합판: ${quantities.plywood}장
  - 단열재: ${quantities.insulation}장
  - 문짝: ${quantities.doorLeaf || 0}짝
  - 문틀: ${quantities.doorFrame || 0}틀
■ 예상 양중 단가: ${priceRange}원 (부가세 별도)
* 현장 상황에 따라 실제 견적은 변동될 수 있습니다.`;

    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleSaveClick = () => {
    if (!showMemoInput) {
      setShowMemoInput(true);
      return;
    }
    
    onSaveHistory(memo.trim() || `${new Date().toLocaleTimeString()} 현장`);
    setMemo('');
    setShowMemoInput(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="glass-card price-display-card" style={{ padding: '28px', color: 'white', overflow: 'hidden', position: 'relative' }}>
      {/* Background Gradient Effect */}
      <div className="card-glow-bg"></div>

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Top Header / Badge */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1.5px', color: 'rgba(255, 255, 255, 0.45)', textTransform: 'uppercase' }}>
            ESTIMATED QUOTATION
          </span>
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            padding: '4px 10px',
            borderRadius: '20px',
            background: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            color: '#a5b4fc',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            산출 점수: <strong style={{ fontWeight: 800 }}>{result.scores.totalScore}점</strong>
          </span>
        </div>

        {/* Big Price Range Banner */}
        <div style={{ textAlign: 'center', padding: '5px 0' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>예상 양중 단가 범위</div>
          <div className="price-range-title">
            {priceRange} <span style={{ fontSize: '24px', fontWeight: 500 }}>원</span>
          </div>
          <div style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.5)', marginTop: '6px' }}>
            기본 단가 기준: {formatCurrency(price)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-warning)', marginTop: '4px', fontWeight: 500 }}>
            * 모든 단가는 부가세(VAT) 별도 금액입니다.
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
          <button
            onClick={handleCopyKakao}
            className="btn-primary"
            style={{ width: '100%', padding: '14px', fontSize: '15px' }}
          >
            {copied ? (
              <>
                <Check size={18} />
                <span>견적 복사 완료!</span>
              </>
            ) : (
              <>
                <Share2 size={18} />
                <span>카카오톡 전송용 복사</span>
              </>
            )}
          </button>

          {/* History Save Control */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {showMemoInput && (
              <input
                type="text"
                value={memo}
                placeholder="현장 이름 또는 메모를 입력하세요 (예: 삼전동 상가)"
                onChange={(e) => setMemo(e.target.value)}
                style={{ fontSize: '13px', padding: '10px' }}
              />
            )}
            <button
              onClick={handleSaveClick}
              className="btn-secondary"
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '13px',
                backgroundColor: showMemoInput ? 'rgba(16, 185, 129, 0.1)' : '',
                borderColor: showMemoInput ? 'var(--color-accent)' : '',
                color: showMemoInput ? 'var(--color-accent)' : '',
              }}
            >
              {saved ? (
                <>
                  <Check size={16} />
                  <span>히스토리에 저장됨!</span>
                </>
              ) : (
                <>
                  <BookmarkPlus size={16} />
                  <span>{showMemoInput ? '견적 저장 완료' : '이 견적 히스토리에 저장'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Styled CSS */}
      <style>{`
        .price-display-card {
          border-color: rgba(16, 185, 129, 0.2) !important;
        }
        .card-glow-bg {
          position: absolute;
          top: -100px;
          right: -100px;
          width: 250px;
          height: 250px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(99, 102, 241, 0.05) 50%, transparent 100%);
          filter: blur(40px);
          pointer-events: none;
        }
        .price-range-title {
          font-size: 30px;
          font-weight: 800;
          background: linear-gradient(135deg, #10b981 0%, #3b82f6 50%, #6366f1 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          letter-spacing: -0.5px;
          display: inline-block;
        }
      `}</style>
    </div>
  );
};
