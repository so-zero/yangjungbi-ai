import React from 'react';
import { Layers, Box, Columns, ShieldAlert, DoorClosed, Square } from 'lucide-react';
import { MaterialQuantities } from '../utils/parser';

interface MaterialInputListProps {
  quantities: MaterialQuantities;
  onChange: (key: keyof MaterialQuantities, value: number) => void;
}

interface MaterialConfig {
  key: keyof MaterialQuantities;
  label: string;
  unit: string;
  max: number;
  step: number;
  icon: React.ReactNode;
  color: string;
}

export const MaterialInputList: React.FC<MaterialInputListProps> = ({ quantities, onChange }) => {
  const materialsConfig: MaterialConfig[] = [
    {
      key: 'gypsum',
      label: '석고',
      unit: '장',
      max: 500,
      step: 1,
      icon: <Layers size={18} />,
      color: '#3b82f6',
    },
    {
      key: 'wood',
      label: '각재',
      unit: '단',
      max: 200,
      step: 1,
      icon: <Box size={18} />,
      color: '#eab308',
    },
    {
      key: 'plywood',
      label: '합판',
      unit: '장',
      max: 200,
      step: 1,
      icon: <Columns size={18} />,
      color: '#ec4899',
    },
    {
      key: 'insulation',
      label: '단열재',
      unit: '장',
      max: 200,
      step: 1,
      icon: <ShieldAlert size={18} />,
      color: '#10b981',
    },
    {
      key: 'doorLeaf',
      label: '문짝',
      unit: '짝',
      max: 50,
      step: 1,
      icon: <DoorClosed size={18} />,
      color: '#8b5cf6',
    },
    {
      key: 'doorFrame',
      label: '문틀',
      unit: '틀',
      max: 50,
      step: 1,
      icon: <Square size={18} />,
      color: '#06b6d4',
    },
  ];

  const handleSliderChange = (key: keyof MaterialQuantities, val: number) => {
    onChange(key, val);
  };

  const handleNumberInputChange = (key: keyof MaterialQuantities, valStr: string) => {
    const val = parseInt(valStr, 10);
    if (isNaN(val)) {
      onChange(key, 0);
    } else {
      onChange(key, Math.max(0, val));
    }
  };

  const adjustQty = (key: keyof MaterialQuantities, amount: number) => {
    const nextVal = Math.max(0, quantities[key] + amount);
    onChange(key, nextVal);
  };

  return (
    <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <h2 style={{ fontSize: '18px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>자재별 수량 조정</span>
        <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-muted)' }}>
          (슬라이더나 버튼으로 세부 변경 가능)
        </span>
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {materialsConfig.map((mat) => {
          const value = quantities[mat.key];

          return (
            <div key={mat.key} className="material-input-row">
              {/* Material Info Header */}
              <div className="mat-header">
                <div className="mat-info">
                  <div className="mat-icon-wrapper" style={{ backgroundColor: `${mat.color}15`, color: mat.color }}>
                    {mat.icon}
                  </div>
                  <span className="mat-label">{mat.label}</span>
                </div>

                {/* Counter & Inputs */}
                <div className="counter-controls">
                  <button
                    onClick={() => adjustQty(mat.key, -5)}
                    className="btn-counter btn-double"
                    title="-5개"
                  >
                    -5
                  </button>
                  <button
                    onClick={() => adjustQty(mat.key, -1)}
                    className="btn-counter"
                    title="-1개"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    value={value || ''}
                    placeholder="0"
                    onChange={(e) => handleNumberInputChange(mat.key, e.target.value)}
                    className="qty-number-input"
                  />
                  <span className="mat-unit">{mat.unit}</span>
                  <button
                    onClick={() => adjustQty(mat.key, 1)}
                    className="btn-counter"
                    title="+1개"
                  >
                    +
                  </button>
                  <button
                    onClick={() => adjustQty(mat.key, 5)}
                    className="btn-counter btn-double"
                    title="+5개"
                  >
                    +5
                  </button>
                </div>
              </div>

              {/* Slider Control */}
              <div className="slider-container">
                <input
                  type="range"
                  min="0"
                  max={mat.max}
                  step={mat.step}
                  value={value}
                  onChange={(e) => handleSliderChange(mat.key, Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, ${mat.color} 0%, ${mat.color} ${(value / mat.max) * 100}%, var(--input-border) ${(value / mat.max) * 100}%, var(--input-border) 100%)`
                  }}
                />
                <div className="slider-ticks">
                  <span>0</span>
                  <span>{mat.max / 2}</span>
                  <span>{mat.max}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Styled CSS */}
      <style>{`
        .material-input-row {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.03);
        }
        .material-input-row:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
        .mat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .mat-info {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .mat-icon-wrapper {
          width: 32px;
          height: 32px;
          border-radius: var(--border-radius-sm);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .mat-label {
          font-weight: 600;
          font-size: 15px;
        }
        .counter-controls {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .qty-number-input {
          width: 60px;
          text-align: center;
          padding: 6px 4px;
          background: var(--input-bg);
          border: 1px solid var(--input-border);
          border-radius: var(--border-radius-sm);
          color: var(--text-main);
          font-weight: 700;
          font-size: 14px;
          -moz-appearance: textfield;
        }
        .qty-number-input::-webkit-outer-spin-button,
        .qty-number-input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .mat-unit {
          font-size: 12px;
          color: var(--text-muted);
          margin-right: 6px;
        }
        .btn-counter {
          width: 28px;
          height: 28px;
          border-radius: var(--border-radius-sm);
          border: 1px solid var(--input-border);
          background: var(--input-bg);
          color: var(--text-main);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.1s ease;
        }
        .btn-counter:hover {
          border-color: var(--color-primary);
          color: var(--color-primary);
        }
        .btn-double {
          font-size: 10px;
          width: 32px;
        }
        .slider-container {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .slider-ticks {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: var(--text-muted);
          padding: 0 4px;
        }
      `}</style>
    </div>
  );
};
