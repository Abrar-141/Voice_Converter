import { ArrowLeft } from 'lucide-react'
import LiveVoiceTools from './LiveVoiceTools'

/* Full-page Live Translation — Transcribe / Translate */
export default function LiveTranslatePage({ onBack }) {
  return (
    <div className="lv-page">
      <div className="lv-page-inner">
        <header className="lv-page-head">
          <button className="lv-back" onClick={() => onBack && onBack()}>
            <ArrowLeft size={14} /> Dashboard
          </button>
          <span className="lv-live-chip"><i /> Live</span>
        </header>
        <LiveVoiceTools />
      </div>
    </div>
  )
}
