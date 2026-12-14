"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, MoveUpRight } from "lucide-react";
import { createDemoRevision } from "@/data/demo-project";
import { HousePreview } from "@/components/house-preview";

export function LandingPage() {
  const revision = useMemo(() => createDemoRevision(), []);
  const [selectedOpeningId, setSelectedOpeningId] = useState(revision.openings[0].id);

  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link href="/" className="brand"><span>AI</span> Architect</Link>
        <nav aria-label="Main navigation">
          <a href="#approach">Approach</a>
          <a href="#experience">Experience</a>
          <Link href="/studio" className="nav-studio">Open studio <MoveUpRight size={15} /></Link>
        </nav>
      </header>

      <a href="#landing-main" className="skip-link">Skip to content</a>
      <main id="landing-main">
        <section className="landing-hero">
          <div className="landing-hero__copy">
            <span className="eyebrow">Your house. Every possibility.</span>
            <h1>See home<br />in a <em>new light.</em></h1>
            <p>Turn architectural plans into a living model of your home. Choose every window and door, then see the same detail from outside and within.</p>
            <div className="landing-hero__actions">
              <Link href="/studio?step=upload" className="button button--primary button--large">Start with your plans <ArrowRight size={18} /></Link>
              <Link href="/studio" className="button button--text button--large">Explore the live house <ArrowDown size={17} /></Link>
            </div>
            <div className="landing-hero__proof">
              <span><Check size={14} /> Geometry first</span>
              <span><Check size={14} /> Interior & exterior</span>
              <span><Check size={14} /> CAD & USD demo</span>
            </div>
          </div>
          <div className="landing-hero__visual">
            <div className="hero-model-meta">
              <div><span className="eyebrow">Live architectural model</span><strong>Courtyard House</strong></div>
              <span className="hero-model-badge">Interactive 3D</span>
            </div>
            <HousePreview revision={revision} selectedOpeningId={selectedOpeningId} onSelect={setSelectedOpeningId} interior={false} cameraPreset="iso" />
            <div className="hero-model-footer"><span>Drag to orbit · scroll to zoom · select an opening</span><span>01 / 03</span></div>
          </div>
        </section>

        <section className="landing-principles" id="experience">
          <article><span>01</span><h2>Your plans, understood.</h2><p>Elevations, openings, and dimensions become one precise architectural scene—not a collection of disconnected images.</p></article>
          <article><span>02</span><h2>Every detail, in place.</h2><p>Change a single frame, finish, grid, or pane. Everything else stays exactly where it belongs.</p></article>
          <article><span>03</span><h2>One home, every angle.</h2><p>The same product appears outside and inside, with matching geometry, options, and a clear preliminary range.</p></article>
        </section>

        <section className="landing-approach" id="approach">
          <div className="landing-approach__heading">
            <span className="eyebrow">A quieter way to design</span>
            <h2>From a drawing<br />to something <em>yours.</em></h2>
          </div>
          <div className="landing-approach__steps">
            <div><span>01</span><div><h3>Upload</h3><p>Bring your plans, photos, and measurements. Your originals remain untouched.</p></div></div>
            <div><span>02</span><div><h3>Review</h3><p>Correct the geometry and every uncertain value before the beautiful rendering begins.</p></div></div>
            <div><span>03</span><div><h3>Design</h3><p>Select any opening and make it yours with real products and live 3D.</p></div></div>
            <div><span>04</span><div><h3>Understand</h3><p>Compare the result and a product-only preliminary range in CAD or USD.</p></div></div>
          </div>
        </section>

        <section className="landing-cta">
          <span className="eyebrow">The next view is yours</span>
          <h2>Let’s open the house.</h2>
          <p>Explore a working demo with real 3D editing, product rules, versions, and estimates.</p>
          <Link href="/studio" className="button button--primary button--large">Enter the design studio <ArrowRight size={18} /></Link>
        </section>
      </main>
      <footer className="landing-footer"><span>AI Architect</span><span>Designed for homes in Canada & the USA.</span></footer>
    </div>
  );
}
