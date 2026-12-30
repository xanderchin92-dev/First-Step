import React, { useState } from 'react';
import { gameStore } from '../state/GameStore';
import { audioEngine } from '../engine/AudioEngine';

const SLIDES = [
  {
    title: 'A Sunlit Awakening',
    subtitle: 'Mossveil Outskirts',
    image: '/assets/illustrations/intro_1.png',
    fallbackGradient: 'from-[#1c3b29] via-[#2b593c] to-[#12261b]',
    body: 'Warm golden sunbeams pierce the canopy. White-haired swordsman Raseo opens his eyes upon soft forest moss—his memories scattered like leaves, only a weathered broadsword resting at his side.',
  },
  {
    title: 'Shelter in Mossveil Village',
    subtitle: 'Rescued by Tiffany',
    image: '/assets/illustrations/intro_2.png',
    fallbackGradient: 'from-[#2f4b2e] via-[#4a6938] to-[#1e2d1b]',
    body: 'Tiffany, master of the Mossveil Training Dojo, discovers Raseo before dusk and guides him into the sunlit woodland sanctuary. Train your blade, befriend forest familiars, and uncover the secrets sealed within Mossveil Ruins.',
  },
];

export const IntroSlides: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [idx, setIdx] = useState(0);
  const [imgError, setImgError] = useState<Record<number, boolean>>({});
  const slide = SLIDES[idx];

  const handleNext = () => {
    audioEngine.unlock();
    audioEngine.play('ui_confirm');
    if (idx < SLIDES.length - 1) {
      setIdx(idx + 1);
    } else {
      gameStore.markIntroSeen();
      onFinish();
    }
  };

  const handleSkip = () => {
    audioEngine.unlock();
    gameStore.markIntroSeen();
    onFinish();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c140f]/95 p-3 sm:p-6">
      <div className="rpg-panel w-full max-w-2xl rounded-xl overflow-hidden flex flex-col">
        {/* Widescreen 16-bit cutscene frame */}
        <div
          className={`relative w-full aspect-video bg-gradient-to-br ${slide.fallbackGradient} overflow-hidden border-b-2 border-[#c99d56]/60`}
        >
          {!imgError[idx] ? (
            <img
              src={slide.image}
              alt={slide.title}
              onError={() => setImgError((prev) => ({ ...prev, [idx]: true }))}
              className="w-full h-full object-cover pixelated"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative">
              <img
                src="/assets/buildings/dojo.png"
                alt="Mossveil Village"
                className="w-40 h-auto pixelated drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)] mb-2"
              />
              <div className="font-pixel text-xs text-sun-300 tracking-wider uppercase">
                Mossveil Village Welcomes You
              </div>
            </div>
          )}
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/65 border border-[#c99d56]/60 font-pixel text-[10px] text-sun-300">
            {slide.subtitle}
          </div>
          <button
            onClick={handleSkip}
            className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/65 hover:bg-black/85 border border-[#c99d56]/50 font-pixel text-[10px] text-parchment-200"
          >
            Skip
          </button>
        </div>

        {/* Story text & controls */}
        <div className="p-4 sm:p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-pixel text-base sm:text-xl text-sun-300">
              {slide.title}
            </h1>
            <div className="flex gap-1.5">
              {SLIDES.map((_, i) => (
                <span
                  key={i}
                  className={`h-2 rounded-full transition-all ${
                    i === idx ? 'w-6 bg-sun-400' : 'w-2 bg-parchment-300/30'
                  }`}
                />
              ))}
            </div>
          </div>

          <p className="font-ui text-sm sm:text-base text-parchment-100/90 leading-relaxed">
            {slide.body}
          </p>

          <div className="flex items-center justify-between pt-2">
            <span className="font-pixel text-[10px] text-parchment-300/70">
              Mossveil: Raseo&apos;s Awakening
            </span>
            <button
              onClick={handleNext}
              className="rpg-btn rpg-btn-emerald px-5 py-2 rounded-lg font-pixel text-xs sm:text-sm text-white"
            >
              {idx < SLIDES.length - 1 ? 'Continue →' : 'Awaken in Mossveil'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
