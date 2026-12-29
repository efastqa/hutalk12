import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Sparkles, ArrowRight, Wand2, Calendar } from 'lucide-react';

interface NewYearTypingBannerProps {
  onOpenPostAd?: () => void;
  onSelectCategory?: (category: string) => void;
}

const MESSAGES = [
  {
    badge: 'Happy New Year 2027 🌟',
    headline: 'Welcome to 2027 on HUTA.lk',
    highlight: 'Sri Lanka’s Premier Marketplace',
    subtext: 'Post your vehicles, property, and electronics with zero commission.',
    cta: 'Explore',
    action: 'All',
  },
  {
    badge: 'New AI Feature ✨',
    headline: 'Try Snap-to-Post AI Today',
    highlight: 'Auto-Fill Ads from Photos',
    subtext: 'Snap or upload a photo — AI instantly drafts title, category, specs & price!',
    cta: 'Post Ad',
    action: 'post_ad',
  },
];

export const NewYearTypingBanner: React.FC<NewYearTypingBannerProps> = ({
  onOpenPostAd,
  onSelectCategory,
}) => {
  const [msgIndex, setMsgIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [charIndex, setCharIndex] = useState(0);

  const currentMsg = MESSAGES[msgIndex];

  useEffect(() => {
    const fullText = `${currentMsg.headline} — ${currentMsg.highlight}`;
    const typingSpeed = isDeleting ? 28 : 52;
    const pauseTime = isDeleting ? 350 : 3200;

    let pauseTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (charIndex < fullText.length) {
          setDisplayedText(fullText.substring(0, charIndex + 1));
          setCharIndex((prev) => prev + 1);
        } else {
          pauseTimer = setTimeout(() => setIsDeleting(true), pauseTime);
        }
      } else {
        if (charIndex > 0) {
          setDisplayedText(fullText.substring(0, charIndex - 1));
          setCharIndex((prev) => prev - 1);
        } else {
          setIsDeleting(false);
          setMsgIndex((prev) => (prev + 1) % MESSAGES.length);
        }
      }
    }, typingSpeed);

    return () => {
      clearTimeout(timer);
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [charIndex, isDeleting, msgIndex, currentMsg]);

  const handleCta = () => {
    if (currentMsg.action === 'post_ad') {
      if (onOpenPostAd) onOpenPostAd();
    } else if (onSelectCategory) {
      onSelectCategory(currentMsg.action);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pt-0.5 pb-2">
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-xl sm:rounded-2xl bg-gradient-to-r from-orange-600 via-[#FF5A36] to-amber-500 px-3.5 py-2.5 sm:py-3 text-white shadow-md overflow-hidden border border-orange-400/30 flex items-center justify-between gap-3"
      >
        {/* Background Ambient Glow */}
        <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />

        <div className="flex items-center gap-2.5 relative z-10 text-left min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-2xs text-white">
            {msgIndex === 0 ? <Calendar className="w-4 h-4 text-amber-200" /> : <Wand2 className="w-4 h-4 text-amber-200" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.2 rounded-full text-amber-200">
                <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                {currentMsg.badge}
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-extrabold tracking-tight leading-snug truncate min-h-[1.25rem]">
              <span>{displayedText}</span>
              <span className="huta-caret inline-block w-0.5 h-3.5 bg-white ml-0.5 align-middle" />
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCta}
          className="relative z-10 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-orange-50 text-[#FF5A36] text-[11px] font-bold shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span>{currentMsg.cta}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </motion.div>
    </div>
  );
};
