'use client';

import React, { useState } from "react";
import { motion, AnimatePresence, useMotionValue, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";
import { RotateCcw, Flame, LogIn, X, Heart, Star, MapPin } from "lucide-react";
import { TransitionLink } from "@/components/ui/transition-link"; // <-- IMPORT ANIMASI

const NEWS_DATA = [
  {
    id: 1,
    title: "Doom Spending",
    tag: "Red Flag Lvl 8",
    desc: "Overthinking masa depan yang buram, pelariannya malah scrolling TikTok Shop dan checkout keranjang oren. Mental aman sementara, dompet menangis.",
    source: "Financial Psych",
    image: "https://images.unsplash.com/photo-1601999705946-aa4ce05c56c2?q=90&w=1080"
  },
  {
    id: 2,
    title: "FOMO Skena",
    tag: "Red Flag Lvl 6",
    desc: "Ngopi 40rb tiap hari di coffeeshop estetik biar dibilang anak skena. Padahal sisa saldo m-banking udah ngos-ngosan buat beli naspad.",
    source: "Tongkrongan Validasi",
    image: "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?q=90&w=1080"
  },
  {
    id: 3,
    title: "Gacha & Top-Up Max",
    tag: "Red Flag Lvl 9",
    desc: "Tengah malem gabut malah gacha waifu atau top-up diamond. Skill tetep ampas, tapi dompet yang kena mental breakdown.",
    source: "Gaming Addiction",
    image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=90&w=1080"
  },
  {
    id: 4,
    title: "Paylater Trap",
    tag: "Red Flag Lvl 10",
    desc: "Outfit full hypebeast, nongkrong selalu on point, tapi belinya pake Paylater cicilan 12 bulan. Tiap awal bulan keringet dingin nungguin DC.",
    source: "OJK Risk Report",
    image: "https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?q=90&w=1080"
  },
  {
    id: 5,
    title: "Self-Reward Delusional",
    tag: "Red Flag Lvl 7",
    desc: "Baru kelar nugas dikit atau bales email doang, self-rewardnya langsung makan AYCE 200rb. Kebangkrutan yang berkedok self-love.",
    source: "Gen Z Core",
    image: "https://images.unsplash.com/photo-1544025162-8a66580f5802?q=90&w=1080"
  },
  {
    id: 6,
    title: "Pecandu Subscription",
    tag: "Red Flag Lvl 5",
    desc: "Langganan Spotify, Netflix, sampe gym membership, tapi dipakenya sebulan sekali doang. Duit nguap disedot sistem autodebet diam-diam.",
    source: "Sistem Lupa Cancel",
    image: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?q=90&w=1080"
  },
  {
    id: 7,
    title: "Amnesia Split Bill",
    tag: "Red Flag Lvl 8",
    desc: "Kalo diajak nongkrong atau party selalu paling depan. Giliran ditagih split bill di grup WA, mendadak slow respon alasannya ketiduran.",
    source: "Realita Circle",
    image: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?q=90&w=1080"
  },
  {
    id: 8,
    title: "Gaji Numpang Lewat",
    tag: "Red Flag Lvl 9",
    desc: "Gaji cair atau uang jajan turun, umurnya cuma bertahan 3 hari dipake fomo hedon. Sisanya bertahan hidup pake doa dan mie instan.",
    source: "Siklus Kemiskinan",
    image: "https://images.unsplash.com/photo-1533421821268-87e42d1d5051?q=90&w=1080"
  }
];

const SwipeCard = ({ news, index, isTop, onSwipe, exitDir, total }: any) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-15, 15]);

  const likeOpacity = useTransform(x, [40, 100], [0, 1]);
  const nopeOpacity = useTransform(x, [-40, -100], [0, 1]);

  const handleDragEnd = (e: any, info: any) => {
    if (info.offset.x > 80) onSwipe("right");
    else if (info.offset.x < -80) onSwipe("left");
  };

  return (
    <motion.div
      custom={exitDir}
      initial={{ scale: 0.95, opacity: 0, y: 30 }}
      animate={{ scale: 1 - index * 0.05, y: index * 20, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
      exit={((dir: string) => ({
        x: dir === "right" ? 500 : dir === "super" ? 0 : -500,
        y: dir === "super" ? -600 : (Math.random() - 0.5) * 100,
        opacity: 0,
        rotate: dir === "right" ? 25 : dir === "left" ? -25 : 0,
        transition: { duration: 0.3 } 
      })) as any}
      style={{ x: isTop ? x : 0, rotate: isTop ? rotate : 0, zIndex: 30 - index }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={handleDragEnd}
      className={cn(
        "absolute top-0 left-0 w-full h-[560px] rounded-[1.75rem] border border-white/10 shadow-[0_30px_60px_rgba(0,0,0,0.9)] overflow-hidden transition-colors",
        isTop ? "cursor-grab active:cursor-grabbing hover:border-white/20" : "pointer-events-none"
      )}
    >
      {isTop && (
        <div className="absolute top-4 left-4 right-4 z-40 flex gap-1.5 pointer-events-none">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-[3px] flex-1 rounded-full",
                i < news.id - 1 ? "bg-white" : i === news.id - 1 ? "bg-white/70" : "bg-white/15"
              )}
            />
          ))}
        </div>
      )}

      {isTop && (
        <motion.div style={{ opacity: likeOpacity }} className="absolute top-16 left-6 z-50 px-5 py-1.5 border-[4px] rounded-xl font-black text-3xl uppercase tracking-widest rotate-[-15deg] pointer-events-none backdrop-blur-sm border-emerald-500 text-emerald-500 bg-emerald-500/10 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
          Gw Bgt
        </motion.div>
      )}

      {isTop && (
        <motion.div style={{ opacity: nopeOpacity }} className="absolute top-16 right-6 z-50 px-5 py-1.5 border-[4px] rounded-xl font-black text-3xl uppercase tracking-widest rotate-[15deg] pointer-events-none backdrop-blur-sm border-red-500 text-red-500 bg-red-500/10 shadow-[0_0_20px_rgba(239,68,68,0.3)]">
          Denial
        </motion.div>
      )}

      <div className="absolute inset-0 bg-zinc-900">
        <img
          src={news.image}
          alt={news.title}
          draggable={false}
          className="w-full h-full object-cover grayscale-[20%] opacity-90 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent h-24" />
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-6 md:p-7 pointer-events-none">
        <div className="flex items-center gap-2 mb-2">
          <h4 className="text-2xl md:text-3xl font-serif text-white leading-tight drop-shadow-md">
            {news.title}
          </h4>
          <span className="text-xs font-mono text-zinc-300/80 bg-black/40 px-2 py-0.5 rounded">{news.tag}</span>
        </div>
        <p className="text-sm md:text-[15px] text-zinc-300 leading-relaxed font-light mb-4 line-clamp-3">
          {news.desc}
        </p>
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          <MapPin size={11} className="text-zinc-500" />
          0km dari circle lo · {news.source}
        </div>
      </div>
    </motion.div>
  );
};

export default function NewsAwareness() {
  const [cards, setCards] = useState(NEWS_DATA);
  const [dosaScore, setDosaScore] = useState(0);
  const [history, setHistory] = useState<typeof NEWS_DATA>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [exitDir, setExitDir] = useState<"left" | "right" | "super">("right");

  const handleSwipe = (dir: "left" | "right" | "super") => {
    if (cards.length === 0) return;

    setExitDir(dir);

    if (dir === "right") setDosaScore((prev) => prev + 1);
    if (dir === "super") setDosaScore((prev) => prev + 2);

    setTimeout(() => {
      setCards((prev) => {
        const [gone, ...rest] = prev;
        setHistory((h) => [gone, ...h]);
        if (rest.length === 0) setTimeout(() => setIsFinished(true), 300);
        return rest;
      });
    }, 50);
  };

  const handleRewind = () => {
    if (history.length === 0 || isFinished) return;
    const [last, ...restHistory] = history;
    setCards((prev) => [last, ...prev]);
    setHistory(restHistory);
  };

  const handleReset = () => {
    setCards(NEWS_DATA);
    setDosaScore(0);
    setHistory([]);
    setIsFinished(false);
  };

  const isRedFlagMatch = dosaScore >= 6;

  return (
    <section id="reality" className="relative w-full py-24 md:py-32 overflow-hidden bg-[#050505] text-zinc-200 min-h-[900px] flex flex-col items-center select-none border-t border-white/5">

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes marquee-bg {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee-bg { animation: marquee-bg 40s linear infinite; }
        @keyframes floatHeart {
          0% { transform: translateY(0) scale(0.8); opacity: 0; }
          20% { opacity: 1; }
          100% { transform: translateY(-140px) scale(1.1); opacity: 0; }
        }
        .animate-float-heart { animation: floatHeart 2.2s ease-out infinite; }
      `}} />

      <div className="absolute top-1/2 left-0 w-[200%] -translate-y-1/2 overflow-hidden pointer-events-none opacity-[0.02] flex z-0">
        <h1 className="text-[10rem] md:text-[15rem] font-serif tracking-tighter whitespace-nowrap animate-marquee-bg">
          REALITY CHECK. REALITY CHECK. REALITY CHECK.
        </h1>
      </div>

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-zinc-800/10 blur-[150px] rounded-full pointer-events-none z-0" />

      {!isFinished && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative z-40 mb-8 md:mb-10 flex flex-col items-center text-center px-4"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-md mb-6 shadow-lg">
            <Flame size={12} className="text-red-500 animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Sakuin Reality Check
            </span>
          </div>
          <h3 className="text-4xl md:text-5xl font-serif text-white tracking-tight mb-4 drop-shadow-lg">
            Swipe Kanan Kalo <span className="text-zinc-500 italic">Relate.</span>
          </h3>
          <p className="text-zinc-400 text-sm font-light drop-shadow-md">
            Kayak nyari jodoh, bedanya ini nyari red flag finansial lo sendiri.
          </p>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 100 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.8, delay: 0.2, type: "spring", bounce: 0.4 }}
        className="relative w-[90%] sm:w-full max-w-[340px] md:max-w-[400px] h-[560px] mt-4 flex justify-center perspective-[1200px] z-20"
      >
        {isFinished && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 flex flex-col items-center justify-center text-center z-50 w-[110%] sm:w-[130%] -left-[5%] sm:-left-[15%]"
          >
            <div className="relative flex items-center justify-center mb-6 h-24">
              <motion.div
                initial={{ x: -40, rotate: -8 }}
                animate={{ x: -18, rotate: -8 }}
                transition={{ delay: 0.15, type: "spring", bounce: 0.5 }}
                className={cn(
                  "w-20 h-20 rounded-full border-2 flex items-center justify-center text-3xl bg-[#0a0a0a] shadow-xl z-10",
                  isRedFlagMatch ? "border-red-500" : "border-emerald-500"
                )}
              >
                🚩
              </motion.div>
              <motion.div
                initial={{ x: 40, rotate: 8 }}
                animate={{ x: 18, rotate: 8 }}
                transition={{ delay: 0.15, type: "spring", bounce: 0.5 }}
                className={cn(
                  "w-20 h-20 rounded-full border-2 flex items-center justify-center text-3xl bg-[#0a0a0a] shadow-xl -ml-6",
                  isRedFlagMatch ? "border-red-500" : "border-emerald-500"
                )}
              >
                💸
              </motion.div>
              {isRedFlagMatch &&
                [0, 0.4, 0.8].map((delay, i) => (
                  <span
                    key={i}
                    className="animate-float-heart absolute text-lg"
                    style={{ animationDelay: `${delay}s`, left: `${45 + i * 5}%` }}
                  >
                    🚩
                  </span>
                ))}
            </div>

            <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500 mb-2">
              {isRedFlagMatch ? "It's a match" : "Gak nyambung"}
            </span>

            <h4 className="text-4xl md:text-5xl font-serif text-white mb-4 tracking-tight px-4">
              {isRedFlagMatch ? "Lo & Red Flag, Cocok Bgt." : "Chemistry Lo Zero Sama Boros."}
            </h4>

            <div className="p-6 md:p-8 rounded-3xl bg-[#0a0a0a] border border-white/5 shadow-2xl mb-8 relative overflow-hidden w-full">
              <div className={cn("absolute top-0 right-0 w-32 h-32 blur-[60px] pointer-events-none", isRedFlagMatch ? "bg-red-500/20" : "bg-emerald-500/20")} />

              <div className="flex items-center justify-center gap-2 mb-4 text-xs font-mono uppercase tracking-widest text-zinc-500 relative z-10">
                Match Rate: <span className={cn("font-bold text-lg", isRedFlagMatch ? "text-red-400" : "text-emerald-400")}>{dosaScore}</span> / {NEWS_DATA.length + 4}
              </div>

              <p className="text-sm md:text-base text-zinc-300 font-light leading-relaxed relative z-10">
                {isRedFlagMatch
                  ? "Fix lu match sama semua red flag finansial di atas. Gaya elit, ekonomi syulit. Dikit-dikit butuh validasi circle, giliran akhir bulan makan promag. Daripada nunggu di-ghosting DC pinjol, mending mulai sadar diri dari sekarang."
                  : "Respect! Lu pinter nolak red flag dan nggak gampang kena mental liat temen flexing. TAPI... sepinter-pinternya lu swipe kiri godaan, lu tetep butuh Sakuin biar cashflow lu makin rapi dan nggak bocor alus."
                }
              </p>
            </div>

            <div className="flex flex-col gap-4 w-full px-6">
              
              {/* TOMBOL CTA SAKUIN (Pake Animasi Baru) */}
              <TransitionLink
                href="/login"
                className="flex items-center justify-center gap-2 w-full py-4 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:scale-[1.03] active:scale-95 transition-all shadow-[0_0_30px_rgba(255,255,255,0.1)]"
              >
                Gas Login Sakuin <LogIn size={16} />
              </TransitionLink>

              <button
                onClick={handleReset}
                className="flex items-center justify-center gap-2 w-full py-4 rounded-full bg-transparent border border-zinc-800 text-zinc-500 text-xs font-bold uppercase tracking-widest hover:text-white hover:bg-zinc-900 transition-all active:scale-95"
              >
                <RotateCcw size={14} /> Swipe Ulang
              </button>
            </div>
          </motion.div>
        )}

        <AnimatePresence custom={exitDir}>
          {!isFinished && cards.slice(0, 3).map((news, index) => (
            <SwipeCard
              key={news.id}
              news={news}
              index={index}
              isTop={index === 0}
              onSwipe={handleSwipe}
              exitDir={exitDir}
              total={NEWS_DATA.length}
            />
          ))}
        </AnimatePresence>
      </motion.div>

      {!isFinished && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.8 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="flex items-center gap-4 md:gap-6 mt-12 z-30"
        >
          <button
            onClick={handleRewind}
            disabled={history.length === 0}
            className="w-11 h-11 rounded-full border border-zinc-700 flex items-center justify-center text-zinc-500 bg-zinc-900/60 hover:text-white hover:border-zinc-500 active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none"
          >
            <RotateCcw size={16} />
          </button>

          <button
            onClick={() => handleSwipe("left")}
            className="w-14 h-14 md:w-16 md:h-16 rounded-full border border-red-500/30 flex items-center justify-center text-red-500 bg-red-500/10 hover:bg-red-500 hover:text-white hover:scale-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(239,68,68,0.1)]"
          >
            <X size={24} className="md:w-7 md:h-7" />
          </button>

          <button
            onClick={() => handleSwipe("super")}
            className="w-12 h-12 rounded-full border border-sky-400/30 flex items-center justify-center text-sky-400 bg-sky-400/10 hover:bg-sky-400 hover:text-white hover:scale-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(56,189,248,0.1)]"
          >
            <Star size={18} className="md:w-5 md:h-5" fill="currentColor" />
          </button>

          <button
            onClick={() => handleSwipe("right")}
            className="w-14 h-14 md:w-16 md:h-16 rounded-full border border-emerald-500/30 flex items-center justify-center text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500 hover:text-white hover:scale-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(16,185,129,0.1)]"
          >
            <Heart size={22} className="md:w-[26px] md:h-[26px]" fill="currentColor" />
          </button>
        </motion.div>
      )}

      {!isFinished && (
        <p className="mt-5 text-[10px] font-mono uppercase tracking-widest text-zinc-600 z-30">
          <Star size={10} className="inline mr-1.5 -mt-0.5 text-sky-400" fill="currentColor" />
          Super Relate = double dosa score
        </p>
      )}

    </section>
  );
}