"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, BookOpen, Check, Leaf, MoveUpRight, Pause, Play, ScanLine, Sprout, Store, Users, Wheat } from "lucide-react";
import { landingCopy, type LandingCopy } from "@/src/lib/landing-content";
import { usePreferences } from "@/src/components/providers";
import styles from "./landing.module.css";

const leafOutline = "M300 410C170 350 140 205 300 70C460 205 430 350 300 410Z";
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const between = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

function GrowingLeaf({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 600 500" fill="none" aria-hidden="true">
    <defs><linearGradient id="leaf-fill" x1="180" y1="100" x2="440" y2="420" gradientUnits="userSpaceOnUse"><stop stopColor="#9fb86d"/><stop offset="1" stopColor="#315f3b"/></linearGradient></defs>
    <path d={leafOutline} fill="url(#leaf-fill)"/>
    <path d="M300 410V96M300 310L210 228M300 255L245 173M300 354L388 272M300 277L366 196" stroke="#dfebba" strokeWidth="2" strokeLinecap="round"/>
    <path d="M300 410C297 442 281 462 258 479" stroke="#315f3b" strokeWidth="6" strokeLinecap="round"/>
  </svg>;
}

function RiceDrawing() {
  return <svg className={styles.riceDrawing} viewBox="0 0 330 480" fill="none" aria-hidden="true">
    {[0, 1, 2].map((i) => <g key={i} className={styles.riceStem} style={{ animationDelay: `${i * -.9}s` }} transform={`translate(${i * 60} ${i === 1 ? -22 : i * 12}) rotate(${(i - 1) * 12} 100 460)`}>
      <path d="M100 460C123 341 137 226 123 78M113 376C62 360 50 325 49 291C89 307 111 331 113 376ZM125 306C175 273 186 241 181 212C147 236 132 267 125 306Z" stroke="currentColor" strokeWidth="2"/>
      {[0, 1, 2, 3, 4, 5].map(j => <g key={j} transform={`translate(${123 + j * 1.8} ${90 + j * 25}) rotate(${j * 3})`}><ellipse cx="-12" cy="-7" rx="7" ry="16" transform="rotate(-40 -12 -7)" fill="currentColor"/><ellipse cx="12" cy="-15" rx="7" ry="16" transform="rotate(40 12 -15)" fill="currentColor"/></g>)}
    </g>)}
  </svg>;
}

function Story({ still, content }: { still: boolean; content: LandingCopy }) {
  const root = useRef<HTMLElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const seed = useRef<SVGGElement>(null);
  const [chapter, setChapter] = useState(0);
  const [enhanced, setEnhanced] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const media = matchMedia("(prefers-reduced-motion: reduce), (max-height: 650px)");
    let frame = 0, top = 0, travel = 1, previousChapter = -1, enabled = false;
    const draw = () => {
      frame = 0;
      const p = clamp((window.scrollY - top) / travel);
      const next = p < .19 ? 0 : p < .35 ? -1 : p < .71 ? 1 : 2;
      if (next !== previousChapter) { setChapter(next); previousChapter = next; }
      element.style.setProperty("--trail", String(between(p, .08, .84)));
      element.style.setProperty("--field-opacity", String(1 - between(p, .12, .22)));
      element.style.setProperty("--leaf-opacity", String(between(p, .32, .43) * (1 - between(p, .69, .78))));
      element.style.setProperty("--leaf-scale", String(.7 + between(p, .32, .68) * .3));
      element.style.setProperty("--network-opacity", String(between(p, .72, .83)));
      element.style.setProperty("--scan-y", `${between(p, .41, .65) * 90}%`);
      element.style.setProperty("--story-progress", `${p * 100}%`);
      const path = trail.current;
      if (path && seed.current) {
        const point = path.getPointAtLength(path.getTotalLength() * between(p, .05, .9));
        seed.current.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${p * 180})`);
      }
    };
    const schedule = () => { if (enabled && !frame) frame = requestAnimationFrame(draw); };
    const measure = () => { top = element.getBoundingClientRect().top + window.scrollY; travel = Math.max(1, element.offsetHeight - window.innerHeight); schedule(); };
    const configure = () => {
      enabled = !media.matches && !still;
      setEnhanced(enabled);
      if (enabled) measure();
      else {
        cancelAnimationFrame(frame); frame = 0;
        element.style.setProperty("--trail", "1");
        element.style.setProperty("--field-opacity", "0");
        element.style.setProperty("--leaf-opacity", "1");
        element.style.setProperty("--leaf-scale", "1");
        element.style.setProperty("--network-opacity", "0");
        element.style.setProperty("--scan-y", "50%");
      }
    };
    configure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    media.addEventListener("change", configure);
    const observer = new ResizeObserver(measure); observer.observe(element);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", measure); media.removeEventListener("change", configure); };
  }, [still]);

  return <section id="journey" ref={root} className={styles.story} data-enhanced={enhanced} aria-label={content.labels.storyLabel}>
    <div className={styles.storyStage}>
      <div className={styles.storyTopline}><span><Sprout size={16}/> {content.labels.seed}</span><a href="#possibilities">{content.labels.skip} <ArrowDown size={14}/></a></div>
      <div className={styles.chapterArea}>
        {content.chapters.map((item, index) => <article key={item.number} className={styles.chapter} data-active={!enhanced || chapter === index} aria-hidden={enhanced && chapter !== index} inert={enhanced && chapter !== index}>
          <span className={styles.eyebrow}>{item.number}<span className={styles.eyebrowLine}/>{item.eyebrow}</span>
          <h2>{item.title.split("\n").map((line, i) => <span key={line}>{line}{i === 0 && <br/>}</span>)}</h2>
          <p>{item.description}</p>
          <span className={styles.chapterTag}><Leaf size={15}/>{item.tag}</span>
        </article>)}
      </div>
      <div className={styles.storyVisual} aria-hidden="true">
        <svg viewBox="0 0 800 650" fill="none" className={styles.storySvg}>
          <defs>
            <pattern id="story-grid" width="44" height="44" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#315f3b" opacity=".18"/></pattern>
            <linearGradient id="story-leaf" x1="300" y1="120" x2="510" y2="470"><stop stopColor="#b9ce79"/><stop offset="1" stopColor="#386b40"/></linearGradient>
          </defs>
          <rect x="30" y="30" width="740" height="590" fill="url(#story-grid)"/>
          <g className={styles.storyField}>
            <circle cx="600" cy="180" r="62" fill="#e6ca64" opacity=".65"/>
            {[0,1,2,3,4,5,6].map(i => <path key={i} d={`M70 ${380+i*25}Q340 ${250+i*25} 745 ${380+i*35}`} stroke={i % 2 ? "#91a66e" : "#315f3b"} strokeWidth="2" opacity={.25+i*.07}/>)}
            <path d="M240 420V250M240 330C190 310 180 285 185 260C219 273 235 300 240 330ZM240 290C286 270 298 239 291 216C263 230 245 257 240 290Z" stroke="#315f3b" strokeWidth="4" strokeLinecap="round"/>
          </g>
          <path ref={trail} className={styles.storyTrail} d="M112 477C320 510 156 92 405 124C674 159 214 593 567 480C763 417 737 265 631 256" pathLength="1" stroke="#b0bc92" strokeWidth="2" strokeDasharray="1"/>
          <g className={styles.storyLeaf}>
            <path d="M404 476C235 396 230 233 405 104C578 238 570 397 404 476Z" fill="url(#story-leaf)"/>
            <path d="M405 474V132M405 390L290 291M405 310L337 208M405 418L510 322M405 331L483 243" stroke="#e6efba" strokeWidth="2"/>
          </g>
          <g className={styles.storyNetwork}>
            <circle cx="405" cy="320" r="182" stroke="#315f3b" opacity=".2" strokeDasharray="4 10"/>
            <path d="M405 320L228 217M405 320L580 218M405 320V501" stroke="#315f3b" strokeWidth="2"/>
            <circle cx="405" cy="320" r="75" fill="#234d34"/>
            <path d="M405 354V286M405 325C368 322 361 299 368 281C396 287 405 303 405 325ZM405 314C441 308 451 288 444 270C415 277 406 293 405 314Z" stroke="#d7e9a6" strokeWidth="3"/>
            {[{x:228,y:217},{x:580,y:218},{x:405,y:501}].map(point=><g key={point.x}><circle cx={point.x} cy={point.y} r="49" fill="#f4f3e9" stroke="#d0d8c5"/><circle cx={point.x} cy={point.y} r="36" stroke="#d0d8c5"/></g>)}
            <path d="M210 236V211L228 197L246 211V236H210ZM219 236V221H237V236M559 214H601M562 214V238H598V214M558 214L565 197H595L602 214M388 514V489L405 479L422 489V514M386 489H424M393 496V510M405 496V510M417 496V510" stroke="#315f3b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </g>
          <g ref={seed} transform="translate(112 477)"><circle r="21" fill="#e5c766" opacity=".18"/><path d="M0 10C-16 6-17-5 0-16C15-5 16 6 0 10Z" fill="#bb852b"/><path d="M0 9V-10" stroke="#fff1b1" strokeWidth="1.5"/></g>
        </svg>
        <div className={styles.scanFrame}><span/><span/><span/><span/><div className={styles.scanLine}/></div>
        <span className={styles.orbitLabel}>FIELD / INSIGHT / COMMUNITY</span>
      </div>
      <div className={styles.storyBottom}><span>{content.labels.storyFooter}</span><div className={styles.storyTrack}><span/></div><span>{chapter === -1 ? "↗" : `0${chapter+1}`} / 03</span></div>
    </div>
  </section>;
}

export function LandingPage() {
  const [still, setStill] = useState(false);
  const { language, setLanguage } = usePreferences();
  const content = landingCopy[language];
  return <div className={`landing-tokens ${styles.landing}`} data-paused={still} data-language={language} lang={language}>
    <a className={styles.skipLink} href="#possibilities">{content.labels.skipPage}</a>
    <header className={styles.header}>
      <a href="#home" className={styles.brand} aria-label={`${content.brand} home`}><Image src="/logo.png" alt="" width={44} height={44} priority/><span>{content.brand}<small>{content.englishName}</small></span></a>
      <nav className={styles.navigation} aria-label={content.labels.navLabel}><a href="#purpose">{content.labels.purpose}</a><a href="#journey">{content.labels.journey}</a><a href="#possibilities">{content.labels.possibilities}</a></nav>
      <div className={styles.headerActions}><div className={styles.languageSwitch} role="group" aria-label="Choose language / ဘာသာစကား ရွေးချယ်ရန်"><button type="button" onClick={()=>setLanguage("en")} aria-pressed={language === "en"} lang="en">EN</button><button type="button" onClick={()=>setLanguage("my")} aria-pressed={language === "my"} lang="my">မြန်မာ</button></div><Link href="/login" className={styles.navLogin}>{content.labels.login} <ArrowUpRight size={17}/></Link></div>
    </header>
    <main>
      <section id="home" className={styles.hero} aria-labelledby="landing-title">
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}><span className={styles.smallSun}/>{content.hero.eyebrow}</span>
          <h1 id="landing-title" key={language}><span className={styles.titleLine}><span>{content.hero.title[0]}</span></span><span className={`${styles.titleLine} ${styles.titleItalic}`}><span>{content.hero.title[1]}</span></span>{language === "my" && <svg className={styles.titleFlourish} viewBox="0 0 520 44" fill="none" aria-hidden="true"><path className={styles.titleFlourishPath} d="M4 25C115 55 290-8 442 22C466 27 485 25 505 12" pathLength="1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><g className={styles.titleFlourishLeaf}><path d="M486 24C472 9 484 0 503 3C507 16 501 23 486 24Z" fill="#8fa66b"/><path d="M483 28L499 7" stroke="#536f42" strokeWidth="1.5" strokeLinecap="round"/></g></svg>}</h1>
          <p className={styles.heroDescription}>{content.hero.description}</p>
          <a href="#journey" className={styles.primaryLink}>{content.labels.follow} <span><ArrowDown size={20}/></span></a>
          <div id="purpose" className={styles.motto}>
            <Sprout size={21}/><p lang="my">{content.motto}</p>
            <svg viewBox="0 0 420 54" fill="none" aria-hidden="true"><path d="M3 35C80 58 239-7 362 25C399 35 409 17 399 10C386 0 368 15 385 22C397 27 409 23 417 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" pathLength="1"/></svg>
          </div>
        </div>
        <div className={styles.heroArt}>
          <div className={styles.heroPhoto}><Image src="/fields.jpg" alt="Sunlight over cultivated fields" fill priority sizes="(max-width: 760px) 90vw, 55vw"/><div className={styles.photoLines} aria-hidden="true"/></div>
          <RiceDrawing/>
          <svg className={styles.heroOrbit} viewBox="0 0 640 640" fill="none" aria-hidden="true"><g transform="rotate(-22 320 320)"><path d="M630 320C630 458 491 570 320 570S10 458 10 320S149 70 320 70S630 182 630 320" stroke="#6f8050" strokeWidth="1"/><g className={styles.orbitTraveller}><ellipse rx="7" ry="11" fill="#c8993f"/><path d="M0-7V7" stroke="#f9efcd" strokeWidth="1"/><circle r="17" stroke="#c8993f" opacity=".25"/></g></g><path d="M548 93L562 105L551 118" stroke="#6f8050" strokeWidth="1.5"/></svg>
          <span className={styles.heroSeal}><Wheat size={25}/><span>{content.labels.rooted}<br/>{content.labels.together}</span></span>
          <span className={styles.fieldNote}><span className={styles.smallSun}/> {content.labels.season}</span>
          <button type="button" className={styles.heroMotion} onClick={()=>setStill(!still)} aria-pressed={still} aria-label={still?content.labels.resumeLabel:content.labels.pauseLabel} title={still?content.labels.resumeLabel:content.labels.pauseLabel}>{still?<Play size={14}/>:<Pause size={14}/>}</button>
        </div>
        <div className={styles.heroBottom}><span><Leaf size={15}/> {content.labels.hands}</span><a href="#journey">{content.labels.scroll} <ArrowDown size={15}/></a><span className={styles.edition}>MYANMAR · AGRICULTURE · TECHNOLOGY</span></div>
      </section>
      <Story still={still} content={content}/>
      <section id="possibilities" className={styles.possibilities} aria-labelledby="possibilities-title">
        <div className={styles.sectionHeading}><span className={styles.eyebrow}>{content.labels.featureEyebrow}</span><h2 id="possibilities-title">{content.labels.featureTitle}<br/><span>{content.labels.featureTitleLast}</span></h2><p>{content.labels.featureIntro}</p></div>
        <div className={styles.features}>{content.features.map((feature,i)=>{
          const Icon=i===0?ScanLine:i===1?BookOpen:Store;
          return <article key={feature.number} className={styles.feature}><div className={styles.featureTop}><span>{feature.number} /</span><Icon size={23}/></div><div className={`${styles.featureDrawing} ${styles[`featureDrawing${i}`]}`} aria-hidden="true">{i===0?<><GrowingLeaf/><div className={styles.miniScan}/></>:i===1?<><div className={styles.bookPage}><Leaf size={23}/><span/><span/><span/><Check size={15}/></div><div className={styles.bookBack}/></>:<><div className={styles.shopDrawing}><Store size={70} strokeWidth={1}/><span><Check size={13}/></span></div><svg viewBox="0 0 240 130"><path d="M10 110C30 50 90 130 120 65S205 16 230 45" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" fill="none"/></svg></>}</div><span className={styles.featureLabel}>{feature.label}</span><h3>{feature.title}</h3><p>{feature.description}</p></article>;
        })}</div>
      </section>
      <section id="community" className={styles.closing} aria-labelledby="closing-title">
        <svg className={styles.closingContours} viewBox="0 0 1440 800" fill="none" aria-hidden="true">{Array.from({length:10},(_,i)=><path key={i} d={`M${-200+i*55} 850C${-350+i*60} 400 ${650+i*35} 620 ${410+i*55} -100`} stroke="currentColor"/>)}</svg>
        <span className={styles.eyebrow}><Users size={17}/>{content.closing.eyebrow}</span>
        <h2 id="closing-title">{content.closing.title.split("\n")[0]}<br/><span>{content.closing.title.split("\n")[1]}</span></h2>
        <p>{content.closing.description}</p>
        <Link href="/login" className={styles.closingLogin}>{content.labels.workspaceLogin} <ArrowUpRight size={20}/></Link>
        <span className={styles.closingLeaf}><Sprout size={50} strokeWidth={1}/></span>
      </section>
    </main>
    <footer className={styles.footer}><a href="#home" className={styles.footerBrand}><Image src="/logo.png" alt="" width={33} height={33}/>{content.brand}</a><span>{content.labels.footer}</span><a href="/login">{content.labels.footerLogin} <MoveUpRight size={14}/></a><button type="button" onClick={()=>setStill(!still)} aria-pressed={still} className={styles.motionControl}>{still?<Play size={14}/>:<Pause size={14}/>} {still?content.labels.enable:content.labels.reduce}</button></footer>
  </div>;
}
