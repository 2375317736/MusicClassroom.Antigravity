import React, { useState } from 'react';
import { X } from 'lucide-react';

interface ImportGuideModalProps {
  open: boolean;
  onClose: () => void;
  onTriggerFilePicker: () => void;
}

export const ImportGuideModal: React.FC<ImportGuideModalProps> = ({
  open,
  onClose,
  onTriggerFilePicker,
}) => {
  const [songQuery, setSongQuery] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        setSubmittedNotice(false);
        onClose();
      }}
      data-testid="import-guide-modal"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h2>寻觅或更换其他曲谱</h2>
          <button
            type="button"
            className="popover-close"
            onClick={() => {
              setSubmittedNotice(false);
              onClose();
            }}
            aria-label="关闭"
          >
            <X size={14} />
          </button>
        </div>

        <p className="modal-prose">
          未来，您只需在此写下喜爱的歌曲名称或歌词片段，系统便会自动为您寻谱并编排成这份手稿样式，供零基础指尖弹奏。
        </p>

        <form
          className="song-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmittedNotice(true);
          }}
        >
          <input
            type="text"
            className="song-search-input"
            placeholder="输入想弹的歌名（如：Call of Silence、月光……）"
            value={songQuery}
            onChange={(e) => {
              setSongQuery(e.target.value);
              setSubmittedNotice(false);
            }}
          />
          <button type="submit" className="manuscript-btn primary">
            寻谱生成
          </button>
        </form>

        {submittedNotice && (
          <div className="coming-soon-note" data-testid="song-gen-coming-soon">
            「依歌名自动生成乐谱」正在仔细打磨中，即将上线。届时写下歌名即可铺开纸页弹奏。
          </div>
        )}

        <div className="modal-secondary-row">
          <span>若您手头已备好本地乐谱，也可直接读取铺开：</span>
          <button
            type="button"
            className="menu-link"
            style={{ textDecoration: 'underline' }}
            onClick={() => {
              setSubmittedNotice(false);
              onClose();
              onTriggerFilePicker();
            }}
          >
            选取本地乐谱
          </button>
        </div>
      </div>
    </div>
  );
};
