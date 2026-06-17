import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Info } from 'lucide-react';
import { CalculationResult } from '../utils/parser';

interface CalculationBreakdownProps {
  result: CalculationResult;
}

export const CalculationBreakdown: React.FC<CalculationBreakdownProps> = ({ result }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="glass-card breakdown-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          background: 'none',
          border: 'none',
          color: 'var(--text-main)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          padding: '4px 0',
          outline: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <HelpCircle size={18} style={{ color: 'var(--color-primary)' }} />
          <span style={{ fontSize: '15px', fontWeight: 600 }}>단가 산출 공식 상세 보기</span>
        </div>
        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {isOpen && (
        <div className="breakdown-content" style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
            * 본 계산은 카카오톡 견적 빅데이터 분석 기반인 <strong>V3.1 모델</strong> 알고리즘을 적용하고 있습니다. 각 자재의 점수 합산에 따라 자동 배정됩니다.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {result.breakdown.map((step, idx) => {
              const isAdjustment = typeof step.result === 'number' && step.result < 0;
              const isTotal = step.name === '최종 합계 점수';

              return (
                <div
                  key={idx}
                  className={`breakdown-step-row ${isTotal ? 'total-row' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '4px' }}>
                    <span className="step-name">{step.name}</span>
                    <span
                      className="step-result"
                      style={{
                        color: isAdjustment ? '#ef4444' : isTotal ? 'var(--color-accent)' : 'var(--text-main)',
                        fontWeight: isTotal || isAdjustment ? 700 : 600,
                      }}
                    >
                      {typeof step.result === 'number' && step.result > 0 && !isTotal ? `+${step.result}` : step.result} 점
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0' }}>
                    <span className="step-formula">{step.formula}</span>
                  </div>

                  <div className="step-description">
                    <Info size={12} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{step.description}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Styled CSS */}
      <style>{`
        .breakdown-step-row {
          padding: 12px;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid var(--border-card);
          border-radius: var(--border-radius-sm);
          font-size: 13px;
          display: flex;
          flex-direction: column;
        }
        .total-row {
          background: rgba(var(--color-primary-base), 0.05);
          border: 1px dashed var(--color-primary);
        }
        .step-name {
          font-weight: 600;
          color: var(--text-main);
        }
        .step-formula {
          font-family: monospace;
          color: var(--color-primary);
          font-size: 12px;
          background: rgba(0, 0, 0, 0.2);
          padding: 2px 6px;
          border-radius: 4px;
        }
        .step-description {
          display: flex;
          gap: 6px;
          align-items: flex-start;
          font-size: 11px;
          color: var(--text-muted);
          line-height: 1.4;
          margin-top: 6px;
        }
      `}</style>
    </div>
  );
};
