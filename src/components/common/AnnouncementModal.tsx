import React, { useEffect } from 'react';
import { X, Pin, Clock, Bell, Sparkles } from 'lucide-react';
import { Announcement } from '../../types';
import { formatDateOnly } from '../../utils/dateUtils';
import { RichTextRenderer } from './RichTextRenderer';

interface AnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  announcement: Announcement | null;
}

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  isOpen,
  onClose,
  announcement,
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !announcement) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-9999 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg sm:max-w-xl max-h-[88vh] rounded-2xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-pink-200 dark:border-stone-750 shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-pink-100 dark:border-stone-800 bg-gradient-to-r from-pink-50/80 via-white to-rose-50/60 dark:from-stone-850 dark:via-stone-900 dark:to-stone-850 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {announcement.isPinned && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 flex items-center gap-1 shrink-0">
                    <Pin className="w-3 h-3" />
                    <span>Đang ghim</span>
                  </span>
                )}
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                    announcement.tag === 'Lưu ý'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                      : announcement.tag === 'Lịch đăng'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      : 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200'
                  }`}
                >
                  {announcement.tag || 'Thông báo'}
                </span>
                <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  <span>{formatDateOnly(announcement.date)}</span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
            title="Đóng thông báo"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 break-words [word-break:break-word] max-w-full">
          <h3 className="font-serif text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug break-words">
            {announcement.title}
          </h3>

          <div className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 font-sans leading-relaxed break-words [word-break:break-word] max-w-full">
            <RichTextRenderer content={announcement.content} indentParagraphs={false} />
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-stone-150 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-850/80 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-1.5 text-stone-500 dark:text-stone-400 font-serif italic text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-pink-500 dark:text-pink-400" />
            <span>Mellifluous • Bảng tin nhà Mel</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-600 text-white font-semibold transition-colors cursor-pointer shadow-xs text-xs"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
