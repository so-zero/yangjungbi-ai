import { useState, useEffect } from 'react';
import { Sun, Moon, Shield } from 'lucide-react';
import { parseMaterialsFromText, calculateYangjungbi, MaterialQuantities } from './utils/parser';
import { TextInputParser } from './components/TextInputParser';
import { MaterialInputList } from './components/MaterialInputList';
import { PriceDisplay } from './components/PriceDisplay';
import { CalculationBreakdown } from './components/CalculationBreakdown';
import { HistoryLog, HistoryItem } from './components/HistoryLog';

function App() {
  // Theme state: default to dark
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('yangjungbi_theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  // Text parser state
  const [text, setText] = useState('');

  // Active quantities (the single source of truth for the calculator)
  const [quantities, setQuantities] = useState<MaterialQuantities>({
    gypsum: 0,
    wood: 0,
    plywood: 0,
    insulation: 0,
    doorLeaf: 0,
    doorFrame: 0,
  });

  // History state
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('yangjungbi_history');
    return saved ? JSON.parse(saved) : [];
  });

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('yangjungbi_theme', theme);
  }, [theme]);

  // Synchronize history with localStorage
  useEffect(() => {
    localStorage.setItem('yangjungbi_history', JSON.stringify(history));
  }, [history]);

  // Handle text change and parse quantities
  const handleTextChange = (newText: string) => {
    setText(newText);
    const parsed = parseMaterialsFromText(newText);
    // Only update quantities if there is some material detected to avoid wiping existing manual values immediately
    if (newText.trim() === '') {
      setQuantities({ gypsum: 0, wood: 0, plywood: 0, insulation: 0, doorLeaf: 0, doorFrame: 0 });
    } else {
      setQuantities(parsed);
    }
  };

  // Handle manual quantity adjustment
  const handleQuantityChange = (key: keyof MaterialQuantities, value: number) => {
    setQuantities((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Handle clearing inputs
  const handleClear = () => {
    setText('');
    setQuantities({ gypsum: 0, wood: 0, plywood: 0, insulation: 0, doorLeaf: 0, doorFrame: 0 });
  };

  // Calculate results based on current quantities
  const result = calculateYangjungbi(quantities);

  // Save current estimation to history
  const handleSaveHistory = (memoText: string) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      memo: memoText,
      quantities: { ...quantities },
      totalScore: result.scores.totalScore,
      priceRange: result.priceRange,
      rawText: text,
    };
    setHistory((prev) => [newItem, ...prev].slice(0, 10)); // Limit to 10 items
  };

  // Restore estimation from history item
  const handleRestoreHistory = (item: HistoryItem) => {
    setQuantities(item.quantities);
    setText(item.rawText || '');
    // Scroll smoothly to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Delete individual history item
  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  // Clear all history items
  const handleClearAllHistory = () => {
    if (window.confirm('모든 견적 내역을 삭제하시겠습니까?')) {
      setHistory([]);
    }
  };

  return (
    <>
      {/* Header */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '24px',
          borderBottom: '1px solid var(--border-card)',
          marginBottom: '24px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img
            src={`${import.meta.env.BASE_URL}daesan-inside-coral-circle-2048.png`}
            alt="대산AI 로고"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              objectFit: 'cover',
              boxShadow: '0 4px 12px rgba(var(--color-primary-base), 0.2)',
            }}
          />
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.5px' }} className="glow-text">
              대산AI
            </h1>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>양중비 자동 계산기</p>
          </div>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="btn-secondary"
          style={{
            width: '40px',
            height: '40px',
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
          }}
          title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      {/* Main Grid Layout */}
      <main className="main-grid">
        {/* Left Side: Inputs */}
        <div className="input-section" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <TextInputParser
            text={text}
            onTextChange={handleTextChange}
            detectedQuantities={parseMaterialsFromText(text)}
            onClear={handleClear}
          />
          <MaterialInputList quantities={quantities} onChange={handleQuantityChange} />
        </div>

        {/* Right Side: Outputs & History */}
        <div className="output-section" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <PriceDisplay result={result} onSaveHistory={handleSaveHistory} />
          <CalculationBreakdown result={result} />
          <HistoryLog
            history={history}
            onRestore={handleRestoreHistory}
            onDelete={handleDeleteHistory}
            onClearAll={handleClearAllHistory}
          />
        </div>
      </main>

      {/* Footer Info */}
      <footer style={{ marginTop: 'auto', paddingTop: '40px', textAlign: 'center', paddingBottom: '20px' }}>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          © 2026 양중비 자동 견적 시스템. All rights reserved.
        </p>
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
          <Shield size={10} />
          입력하신 견적 데이터는 서버에 전송되지 않으며 브라우저에 안전하게 보관됩니다.
        </p>
      </footer>

      {/* Main Grid Responsive Styles */}
      <style>{`
        .main-grid {
          display: grid;
          grid-template-columns: 1.1fr 0.9fr;
          gap: 24px;
          align-items: start;
        }

        @media (min-width: 901px) {
          .parser-card, .price-display-card {
            min-height: 310px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .parser-card textarea {
            flex-grow: 1;
          }
        }

        @media (max-width: 900px) {
          .main-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </>
  );
}

export default App;
