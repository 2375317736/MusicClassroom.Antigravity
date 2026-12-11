import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Volume2, X } from 'lucide-react';
import type { TeachingCardData } from '../types/music';

interface TeachingPopoverProps {
  card: TeachingCardData | null;
  containerWidth: number;
  onClose: () => void;
  onPlaySampleNote?: (midi: number) => void;
}

const ManuscriptStaffIllustration: React.FC = () => (
  <svg
    viewBox="0 0 280 96"
    width="100%"
    height="86"
    style={{
      display: 'block',
      background: '#efe5d0',
      borderRadius: 4,
      marginBottom: 10,
      border: '1px solid #d5c5a3',
    }}
  >
    {[22, 34, 46, 58, 70].map((y, idx) => (
      <g key={y}>
        <line x1="26" y1={y} x2="256" y2={y} stroke="#6b5b45" strokeWidth="1" />
        <text x="11" y={y + 3} fontSize="8.5" fill="#6b5b45" fontFamily="serif">
          {5 - idx}
        </text>
      </g>
    ))}
    {/* Middle C ledger line */}
    <line x1="48" y1="82" x2="70" y2="82" stroke="#1f4e48" strokeWidth="1.4" />
    <ellipse cx="59" cy="82" rx="5.2" ry="3.8" fill="#1f4e48" />
    <text x="59" y="93" fontSize="8.5" fill="#1f4e48" fontFamily="serif" textAnchor="middle">
      中央 C (do)
    </text>

    {[
      { y: 64, label: 'F · fa', x: 112 },
      { y: 52, label: 'A · la', x: 148 },
      { y: 40, label: 'C · do′', x: 184 },
      { y: 28, label: 'E · mi′', x: 222 },
    ].map((item) => (
      <g key={item.label}>
        <ellipse cx={item.x} cy={item.y} rx="4.8" ry="3.6" fill="#8c5a2b" />
        <text x={item.x} y={item.y - 6} fontSize="8.2" fill="#5c3a1a" fontFamily="serif" textAnchor="middle">
          {item.label}
        </text>
      </g>
    ))}
    <text x="166" y="13" fontSize="9" fill="#5c3a1a" fontFamily="serif" fontStyle="italic" textAnchor="middle">
      四间自下而上：F · A · C · E
    </text>
  </svg>
);

export const TeachingPopover: React.FC<TeachingPopoverProps> = ({
  card,
  containerWidth,
  onClose,
  onPlaySampleNote,
}) => {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [card?.id]);

  if (!card) return null;

  const popoverWidth = 352;
  const left = Math.max(
    14,
    Math.min(card.anchorX - popoverWidth / 2, Math.max(14, containerWidth - popoverWidth - 14)),
  );
  const top = Math.max(18, card.anchorY + 22);

  return (
    <div
      className="teaching-popover"
      style={{ left: `${left}px`, top: `${top}px`, width: `${popoverWidth}px` }}
      role="dialog"
      aria-label={card.title}
      data-testid="teaching-popover"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="teaching-popover-header">
        <div>
          <span className="teaching-badge">{card.badge}</span>
          <h3 className="teaching-title">{card.title}</h3>
        </div>
        <button type="button" className="popover-close" onClick={onClose} aria-label="关闭批注">
          <X size={14} />
        </button>
      </div>

      {card.kind === 'staffLines' && <ManuscriptStaffIllustration />}

      <p className="teaching-body">{card.basicSummary}</p>
      <div className="teaching-action-tip">{card.basicActionTip}</div>

      {expanded && (
        <div className="teaching-deep-box" data-testid="teaching-deep-layer">
          <div>
            <strong>乐史溯源：</strong>
            {card.deepPrinciple}
          </div>
          <div style={{ marginTop: 6 }}>
            <strong>手稿心诀：</strong>
            {card.deepMemoryTip}
          </div>
        </div>
      )}

      <div className="teaching-actions">
        <button
          type="button"
          className="manuscript-btn"
          onClick={() => setExpanded((prev) => !prev)}
          data-testid="toggle-deep-teaching"
        >
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {expanded ? '合上考据' : '展开乐史与心诀'}
        </button>

        {card.relatedMidi !== undefined && onPlaySampleNote && (
          <button
            type="button"
            className="manuscript-btn primary"
            onClick={() => onPlaySampleNote(card.relatedMidi!)}
          >
            <Volume2 size={13} />
            试听此音
          </button>
        )}
      </div>
    </div>
  );
};
