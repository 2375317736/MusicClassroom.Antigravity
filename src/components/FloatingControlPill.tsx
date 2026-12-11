import React, { useRef } from 'react';
import type { PracticePhase } from '../types/music';

interface FloatingControlPillProps {
  completedCount: number;
  totalCount: number;
  phase: PracticePhase;
  playbackRate: number;
  metronomeSound: boolean;
  isUserImported: boolean;
  keyboardOpen: boolean;
  onImportFile: (file: File) => void;
  onResetToBuiltin: () => void;
  onToggleListen: () => void;
  onToggleMetronome: () => void;
  onRestart: () => void;
  onCycleRate: () => void;
  onToggleKeyboard: () => void;
  onOpenSongDialog: () => void;
}

export const FloatingControlPill: React.FC<FloatingControlPillProps> = ({
  completedCount,
  totalCount,
  phase,
  playbackRate,
  metronomeSound,
  isUserImported,
  keyboardOpen,
  onImportFile,
  onResetToBuiltin,
  onToggleListen,
  onToggleMetronome,
  onRestart,
  onCycleRate,
  onToggleKeyboard,
  onOpenSongDialog,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <nav className="corner-manuscript-menu" aria-label="手稿工具栏" data-testid="floating-capsule">
      <input
        ref={fileInputRef}
        type="file"
        accept=".mxl,.musicxml,.xml"
        style={{ display: 'none' }}
        data-testid="score-file-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportFile(file);
          e.target.value = '';
        }}
      />

      <span className="menu-progress" data-testid="progress-readout">
        {completedCount}/{totalCount}
      </span>

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onOpenSongDialog();
          e.currentTarget.blur();
        }}
        data-testid="import-guide-btn"
      >
        更换曲目
      </button>

      {isUserImported && (
        <>
          <span className="menu-sep">·</span>
          <button
            type="button"
            className="menu-link"
            onClick={(e) => {
              onResetToBuiltin();
              e.currentTarget.blur();
            }}
          >
            默认手稿
          </button>
        </>
      )}

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onToggleListen();
          e.currentTarget.blur();
        }}
        data-testid="listen-preview-btn"
      >
        {phase === 'listening' ? '止乐' : '试听'}
      </button>

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onCycleRate();
          e.currentTarget.blur();
        }}
        data-testid="rate-cycle-btn"
      >
        {playbackRate}×
      </button>

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onToggleMetronome();
          e.currentTarget.blur();
        }}
      >
        {metronomeSound ? '拍音开' : '拍音关'}
      </button>

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onRestart();
          e.currentTarget.blur();
        }}
        data-testid="restart-btn"
      >
        重来
      </button>

      <span className="menu-sep">·</span>

      <button
        type="button"
        className="menu-link"
        onClick={(e) => {
          onToggleKeyboard();
          e.currentTarget.blur();
        }}
        data-testid="toggle-keyboard-btn"
      >
        {keyboardOpen ? '隐键' : '琴键'}
      </button>
    </nav>
  );
};
