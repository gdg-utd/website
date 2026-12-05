import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { advisors } from "@/data/advisors";
import { CHAPTER_URL } from "@/lib/gdg";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about GDG UTDallas, its programs, and the people who support the chapter.",
  alternates: { canonical: "/about" },
};

const programs = [
  {
    number: "01",
    title: "Technical events",
    description: "Workshops and technical sessions cover practical tools, current technologies, and guided project builds.",
    accent: "blue",
  },
  {
    number: "02",
    title: "SPRINT",
    description: "An eight-week program where mentees build a project in small teams with support from a mentor.",
    accent: "green",
  },
  {
    number: "03",
    title: "Community",
    description: "Meetups and social events give students a straightforward way to meet other people interested in technology.",
    accent: "yellow",
  },
];

export default function AboutPage() {
  return (
    <div className="about-page">
      <SiteHeader />

      <main id="main-content" tabIndex={-1}>
        <section className="about-page-hero shell">
          <div className="about-page-copy">
            <p className="section-label">About GDG UTDallas</p>
            <h1>A student developer community at UT Dallas.</h1>
            <p>
              Google Developer Groups on Campus at The University of Texas at Dallas (GDG UTD) brings students together through technical events, collaborative projects, and opportunities to learn from one another. The chapter was previously known as Google Developer Student Club (GDSC UTD).
            </p>
          </div>
          <Image
            className="about-page-photo"
            src="/pictures/about-classroom.webp"
            alt="GDG UTDallas students posing together in a UT Dallas classroom"
            width={1800}
            height={1080}
            sizes="(max-width: 720px) calc(100vw - 32px), (max-width: 960px) min(700px, calc(100vw - 48px)), (max-width: 1228px) calc(56vw - 67px), 620px"
            loading="eager"
          />
        </section>

        <section className="about-mission">
          <div className="shell about-mission-layout">
            <div>
              <p className="section-label">What we do</p>
              <h2>Learn, build, and meet other developers.</h2>
            </div>
            <div className="about-mission-copy">
              <p>
                Our events are designed for students at different experience levels. Some sessions introduce a tool or topic; others give participants time to build, ask questions, and work alongside a team.
              </p>
              <p>
                The chapter is run by student officers. Programs and events change throughout the year based on what students want to learn and build.
              </p>
              <p className="about-membership-note">
                Our <a href={CHAPTER_URL} target="_blank" rel="noreferrer">official GDG chapter page</a> lists <strong>1,197 group members</strong> as of <time dateTime="2026-10-25">October 25, 2026</time>. This count reflects members registered on the GDG platform.
              </p>
            </div>
          </div>
        </section>

        <section className="about-programs-page shell" aria-labelledby="about-programs-title">
          <div className="about-page-heading">
            <p className="section-label">Programs and events</p>
            <h2 id="about-programs-title">What you can take part in.</h2>
          </div>
          <div className="about-program-grid">
            {programs.map((program) => (
              <article className={`about-program-card about-program-${program.accent}`} key={program.number}>
                <span>{program.number}</span>
                <h3>{program.title}</h3>
                <p>{program.description}</p>
              </article>
            ))}
          </div>
          <div className="about-program-links">
            <Link href="/sprints">Learn about SPRINT <span aria-hidden="true">→</span></Link>
            <Link href="/events">View upcoming events <span aria-hidden="true">→</span></Link>
          </div>
        </section>

        <section className="advisor-section" aria-labelledby="advisor-title">
          <div className="shell">
            <div className="advisor-heading">
              <div>
                <p className="section-label">Chapter leadership</p>
                <h2 id="advisor-title">Faculty advisors.</h2>
              </div>
              <p>Meet the faculty advisors who support GDG UTDallas and its student leadership.</p>
            </div>
            <div className="advisor-grid">
              {advisors.map((advisor) => (
                <article className="advisor-card" key={advisor.name}>
                  <div className="advisor-photo">
                    <Image
                      src={advisor.photo}
                      alt={`Portrait of ${advisor.name}`}
                      fill
                      sizes="(max-width: 720px) 210px, 180px"
                      style={{ objectPosition: advisor.photoPosition }}
                    />
                  </div>
                  <div>
                    <h3>{advisor.name}</h3>
                    <p>{advisor.role}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

      </main>

      <SiteFooter />
    </div>
  );
}
