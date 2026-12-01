import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Card } from "../components/Placement";
import { BrandLogo } from "../components/ui";
import {
  SpringHoverCard,
  TabSelector,
  RollingNumber,
  staggerContainer,
  fadeUpItem,
  SNAPPY_SPRING,
  SMOOTH_SPRING,
  getMotionTransition,
} from "../components/motion";

const features = [
  [
    "01",
    "Companies you can apply to",
    "See right away which CGPA, 10th/12th, backlog, or branch rule unlocks or blocks each drive.",
  ],
  [
    "02",
    "Why a company is locked",
    "Separate fixed college rules from your actual coding and interview skills.",
  ],
  [
    "03",
    "Real test & round history",
    "Track past online test (OA) and interview rounds cleanly without guesswork.",
  ],
  [
    "04",
    "Clear next steps",
    "Get simple weekly actions and quick wins to raise your test clearance chance.",
  ],
];

const stories = [
  {
    img: "/card-3step-path.jpg",
    tag: "3-Step Path",
    title: "1. Eligibility → 2. Online Test → 3. Interview",
    desc: "Every step is scored separately so you always know what to focus on next.",
  },
  {
    img: "/card-coding-profiles.jpg",
    tag: "Coding Profiles",
    title: "Sync LeetCode, Codeforces, CodeChef & GitHub",
    desc: "Connect your handles once and turn real coding practice into verified readiness.",
  },
  {
    img: "/card-quick-wins.jpg",
    tag: "Quick Wins",
    title: "See what helps and what holds you back",
    desc: "See which skills help your score most and how practicing DSA or Aptitude raises it.",
  },
];

const educationQuotes = [
  {
    quote:
      "Failure will never overtake me if my determination to succeed is strong enough.",
    author: "A. P. J. Abdul Kalam",
    tag: "Resilience",
  },
  {
    quote:
      "Success is not final, failure is not fatal: it is the courage to continue that counts.",
    author: "Winston Churchill",
    tag: "Keep Going",
  },
  {
    quote:
      "You may encounter many defeats, but you must not be defeated.",
    author: "Maya Angelou",
    tag: "Inner Strength",
  },
  {
    quote:
      "What lies behind us and what lies before us are tiny matters compared to what lies within us.",
    author: "Ralph Waldo Emerson",
    tag: "Self-Belief",
  },
  {
    quote:
      "I have not failed. I've just found 10,000 ways that won't work.",
    author: "Thomas A. Edison",
    tag: "Persistence",
  },
  {
    quote:
      "Arise, awake, and stop not until the goal is reached.",
    author: "Swami Vivekananda",
    tag: "Keep Moving",
  },
];

export default function Home() {
  const [cgpa, setCgpa] = useState(8.7);
  const [backlogs, setBacklogs] = useState(0);
  const [tab, setTab] = useState("board");
  const [marqueePaused, setMarqueePaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const board = 57;
  const blocked = cgpa < 7 || backlogs > 0 || (tab === "board" && board < 60);

  return (
    <div className="bg-[#FAF6F0] min-h-screen text-stone-900 overflow-x-hidden">
      <motion.nav
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={getMotionTransition(prefersReducedMotion, SMOOTH_SPRING)}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 flex items-center justify-between gap-4"
      >
        <Link to="/" className="shrink-0">
          <BrandLogo size="md" />
        </Link>
        <div className="flex items-center gap-3 sm:gap-4">
          <a
            href="#eligibility"
            className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-stone-900 hover:bg-[#EFE7DA]/80 transition-colors"
          >
            Try Eligibility Check
          </a>
          <Link
            className="inline-flex items-center justify-center rounded-full bg-stone-900 px-5 py-2.5 sm:px-6 sm:py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#1B4332] active:scale-[0.97] transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60"
            to="/login"
          >
            Sign in
          </Link>
        </div>
      </motion.nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6">
        <motion.section
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="py-10 sm:py-16 md:py-20 grid lg:grid-cols-2 gap-10 lg:gap-12 items-center"
        >
          <motion.div variants={fadeUpItem}>
            <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold tracking-tighter leading-[1.04]">
              Know where you stand.
              <br />
              <span className="text-emerald-600">Before placement season.</span>
            </h1>
            <p className="text-stone-600 text-base sm:text-lg leading-relaxed max-w-xl mt-6 sm:mt-7">
              See which campus drives you qualify for, check your online test and
              interview readiness, and get clear weekly steps to improve.
            </p>
            <div className="flex flex-wrap gap-3 sm:gap-4 mt-8 sm:mt-9">
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center rounded-full bg-[#1B4332] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#143325] active:scale-[0.97] transition-all shadow-md shadow-[#1B4332]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/60"
              >
                Open your dashboard →
              </Link>
              <a
                href="#eligibility"
                className="inline-flex items-center justify-center rounded-full border border-[#DDD3C4] bg-[#FFFDF9] hover:bg-white hover:border-stone-900 px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-stone-800 active:scale-[0.97] transition-all shadow-2xs"
              >
                Try an eligibility example
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 mt-7">
              {["Live Eligibility Rules", "Online Test Predictor", "Verified Projects"].map((chip) => (
                <span
                  key={chip}
                  className="px-3 py-1 rounded-full bg-[#F3ECE1] border border-[#E7DFD3] text-[11px] font-semibold text-stone-700"
                >
                  ✓ {chip}
                </span>
              ))}
            </div>
          </motion.div>

          <motion.div
            variants={fadeUpItem}
            className="bg-stone-900 text-white rounded-[32px] sm:rounded-[36px] p-7 sm:p-8 md:p-11 relative shadow-[0_20px_45px_-15px_rgba(28,25,23,0.35)] border border-stone-800"
          >
            <span className="text-emerald-400 text-xs uppercase font-bold tracking-widest block">
              Your 4-Step Placement Path
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-4 sm:mt-5">
              A policy cutoff is not a measure of potential.
            </h2>
            <div className="space-y-4 mt-7">
              {[
                ["1. Eligibility Check", "See which companies match your CGPA, branch, and backlogs"],
                ["2. Online Test Chance", "Understand what lifts or lowers your OA score"],
                ["3. Interview Readiness", "Show verified projects, internships, and core CS skills"],
                ["4. Your Action Plan", "Follow quick wins tailored to your target companies"],
              ].map(([stepTitle, stepDesc], i) => (
                <div
                  key={stepTitle}
                  className="flex items-start gap-3.5 border-b border-white/10 pb-3.5 last:border-b-0 last:pb-0"
                >
                  <span className="w-8 h-8 rounded-full bg-white/10 grid place-items-center text-emerald-400 text-xs font-mono tabular-nums shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <div>
                    <span className="font-semibold text-sm sm:text-base block">{stepTitle}</span>
                    <span className="text-stone-400 text-xs leading-relaxed block mt-0.5">{stepDesc}</span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.section>

        {/* Bento Feature Cards */}
        <motion.section
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="pb-14 sm:pb-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          {features.map(([n, title, desc]) => (
            <motion.div key={n} variants={fadeUpItem}>
              <SpringHoverCard
                className="bg-[#FFFDF9] p-6 sm:p-7 rounded-[28px] border border-stone-200/90 border-b-2 border-b-stone-300/80 shadow-[0_6px_20px_-6px_rgba(28,25,23,0.08)] h-full"
              >
                <span className="text-emerald-700 font-mono tabular-nums text-xs font-bold">
                  {n}
                </span>
                <h2 className="font-extrabold text-xl mt-4 text-stone-900">{title}</h2>
                <p className="text-sm text-stone-600 leading-relaxed mt-2.5">
                  {desc}
                </p>
              </SpringHoverCard>
            </motion.div>
          ))}
        </motion.section>

        {/* Visual Showcase Strip using custom 3D theme illustrations */}
        <motion.section
          id="how-it-helps"
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="pb-14 sm:pb-16"
        >
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-emerald-700 font-bold">
                How PlaceIQ helps
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">
                Clear steps from classroom to offer
              </h2>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {stories.map((item, idx) => (
              <motion.article
                key={item.title}
                initial={{ opacity: 0, y: 28, scale: 0.92 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.25 }}
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : { y: -8, scale: 1.025 }
                }
                transition={{
                  type: "spring",
                  stiffness: 360,
                  damping: 22,
                  delay: idx * 0.09,
                }}
                className="group rounded-[24px] bg-[#FFFDF9] border border-[#E7DFD3]/90 shadow-[0_4px_20px_-4px_rgba(28,25,23,0.07),0_2px_6px_-1px_rgba(28,25,23,0.03)] hover:border-emerald-300/90 hover:shadow-[0_18px_36px_-10px_rgba(27,67,50,0.16)] transition-shadow duration-300 overflow-hidden flex flex-col cursor-default"
              >
                <div className="h-44 sm:h-48 bg-[#F3ECE1] overflow-hidden relative">
                  <img
                    src={item.img}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-translate-y-1"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-stone-900/85 text-[#FAF6F0] text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs shadow-sm transition-transform duration-300 group-hover:scale-105">
                    {item.tag}
                  </span>
                </div>
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 leading-snug group-hover:text-[#1B4332] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </motion.section>

        {/* Interactive Eligibility Example */}
        <section id="eligibility" className="py-10 sm:py-12 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <span className="text-xs uppercase tracking-widest text-emerald-700 font-bold">
              Interactive example
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl tracking-tight font-extrabold mt-4">
              Same student.
              <br />
              Different opportunities.
            </h2>
            <p className="mt-5 text-stone-600 max-w-lg leading-relaxed">
              Try sliding your CGPA or changing backlogs to see how a company
              with a 60% 12th-board cutoff compares to one without it.
            </p>
            <p className="mt-4 font-semibold text-stone-800">
              Past board marks can&apos;t be changed — focusing on the right companies can.
            </p>
          </div>
          <Card title="Explore company policies">
            <TabSelector
              tabs={[
                { id: "board", label: "Board cutoff (60%)" },
                { id: "open", label: "No board cutoff" },
              ]}
              activeTab={tab}
              onChange={setTab}
              layoutId="policyExample"
            />
            <div className="space-y-4 mt-5">
              <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DFD3] p-4">
                <div className="flex items-center justify-between text-sm font-semibold mb-2">
                  <span className="text-stone-700">Your CGPA</span>
                  <motion.span
                    key={cgpa}
                    initial={{ scale: 0.9, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={getMotionTransition(prefersReducedMotion, SNAPPY_SPRING)}
                    className="px-2.5 py-0.5 rounded-full bg-[#1B4332] text-[#FAF6F0] font-mono tabular-nums text-xs font-bold"
                  >
                    {cgpa.toFixed(1)}
                  </motion.span>
                </div>
                <input
                  className="w-full accent-emerald-600 cursor-pointer"
                  aria-label="Example CGPA"
                  type="range"
                  min="4"
                  max="10"
                  step="0.1"
                  value={cgpa}
                  onChange={(e) => setCgpa(Number(e.target.value))}
                />
                <div className="flex justify-between text-[10px] font-mono text-stone-400 mt-1">
                  <span>4.0</span>
                  <span>7.0 cutoff</span>
                  <span>10.0</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F3ECE1]/80 border border-[#E7DFD3] p-3.5 flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    12th Marks (Fixed)
                  </span>
                  <span className="text-xl font-extrabold font-mono tabular-nums text-stone-900 mt-1">
                    {board}%
                  </span>
                </div>

                <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DFD3] p-3.5 flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    Active Backlogs
                  </span>
                  <div className="flex items-center justify-between mt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setBacklogs((b) => Math.max(0, b - 1))}
                      className="w-7 h-7 rounded-full bg-white border border-[#DDD3C4] hover:border-stone-900 text-stone-800 font-bold text-sm flex items-center justify-center cursor-pointer"
                      aria-label="Decrease backlogs"
                    >
                      −
                    </motion.button>
                    <span className="text-xl font-extrabold font-mono tabular-nums text-stone-900">
                      <RollingNumber value={backlogs} />
                    </span>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setBacklogs((b) => Math.min(20, b + 1))}
                      className="w-7 h-7 rounded-full bg-white border border-[#DDD3C4] hover:border-stone-900 text-stone-800 font-bold text-sm flex items-center justify-center cursor-pointer"
                      aria-label="Increase backlogs"
                    >
                      +
                    </motion.button>
                  </div>
                </div>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${blocked}-${tab}-${cgpa < 7}-${backlogs > 0}`}
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={getMotionTransition(prefersReducedMotion, SNAPPY_SPRING)}
                className={`rounded-2xl p-4 mt-5 border flex items-start gap-3 ${
                  blocked
                    ? "bg-amber-50 text-amber-900 border-amber-200/90"
                    : "bg-emerald-50 text-emerald-900 border-emerald-200/90"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold ${
                    blocked ? "bg-amber-200/80 text-amber-900" : "bg-emerald-500 text-white"
                  }`}
                >
                  {blocked ? "!" : "✓"}
                </span>
                <div>
                  <p className="font-extrabold text-base leading-snug">
                    {blocked ? "Blocked by company cutoff" : "You qualify for this company"}
                  </p>
                  <p className="text-xs mt-1 leading-relaxed">
                    {cgpa < 7
                      ? "CGPA is below 7.0. "
                      : backlogs > 0
                        ? "Requires zero active backlogs. "
                        : tab === "board" && board < 60
                          ? "12th marks are below 60% — switch to 'No board cutoff' above!"
                          : "Meets all academic rules. Skills are scored separately."}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </Card>
        </section>

        {/* Quotes Marquee */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={getMotionTransition(prefersReducedMotion, SMOOTH_SPRING)}
          className="py-14 sm:py-16"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-emerald-700 font-bold">
                One missed cutoff is not the end
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-2">
                It&apos;s okay if a door stays closed — keep building
              </h2>
            </div>
          </div>

          <div
            className="relative overflow-hidden py-4 -mx-2 px-2"
            onMouseEnter={() => setMarqueePaused(true)}
            onMouseLeave={() => setMarqueePaused(false)}
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#FAF6F0] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#FAF6F0] to-transparent z-10" />

            <div
              className="animate-marquee"
              style={{ animationPlayState: marqueePaused ? "paused" : "running" }}
            >
              {[0, 1].map((loopIndex) => (
                <div
                  key={loopIndex}
                  className="flex gap-6 pr-6 shrink-0"
                  aria-hidden={loopIndex === 1}
                >
                  {educationQuotes.map((item, idx) => (
                    <article
                      key={`${loopIndex}-${idx}`}
                      className="w-[295px] sm:w-[370px] shrink-0 bg-[#FFFDF9] rounded-[24px] p-6 sm:p-7 border border-[#E7DFD3]/90 shadow-[0_6px_22px_-6px_rgba(28,25,23,0.09),0_2px_6px_rgba(28,25,23,0.04)] flex flex-col justify-between hover:-translate-y-1.5 hover:border-emerald-300/90 hover:shadow-[0_18px_34px_-10px_rgba(27,67,50,0.16)] transition-all duration-300"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span className="text-emerald-600 font-serif text-3xl leading-none">
                            &ldquo;
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-stone-800 text-base font-medium leading-relaxed">
                          {item.quote}
                        </p>
                      </div>
                      <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900">
                          — {item.author}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-stone-400">
                          0{idx + 1} / 0{educationQuotes.length}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      </main>

      <footer className="border-t border-stone-200 p-8 text-center text-xs uppercase tracking-widest text-stone-500">
        PlaceIQ · Placement Readiness &amp; Opportunity Guidance
      </footer>
    </div>
  );
}
