import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/api";
import { getCertificates, getEducation, getSkills, getWorkExperience } from "@/api/queries";
import { PageState } from "@/components/feedback/page-state";
import { InlineState } from "@/components/feedback/inline-state";
import { MarkdownContent } from "@/components/data-display/markdown-content";
import { PageIntro } from "@/components/layout/page-intro";
import { Button } from "@/components/ui/button";
import { ExternalLink as ExternalAnchor } from "@/components/ui/external-link";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatRange } from "./cvData";
import { calculateScrollProgress } from "./cvNavigation";
import "./CVPage.css";

const sections = ["experience", "education", "skills", "certificates"] as const;
const sectionsBottomUp = [...sections].reverse();

export function CVPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "kk" ? "kk" : "en";
  const work = useQuery({ queryKey: queryKeys.cv.work, queryFn: getWorkExperience });
  const education = useQuery({ queryKey: queryKeys.cv.education, queryFn: getEducation });
  const skills = useQuery({ queryKey: queryKeys.cv.skills, queryFn: getSkills });
  const certificates = useQuery({ queryKey: queryKeys.cv.certificates, queryFn: getCertificates });
  const queries = [work, education, skills, certificates];
  const isInitialLoading = queries.every((query) => query.isPending);
  const progressRef = useRef<HTMLSpanElement>(null);
  const [activeSection, setActiveSection] = useState<(typeof sections)[number]>("experience");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);

  async function downloadPdf() {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setPdfFailed(false);

    try {
      const { downloadCvPdf } = await import("./cvPdf");
      await downloadCvPdf({
        work: work.data ?? [],
        education: education.data ?? [],
        skills: skills.data ?? [],
        certificates: certificates.data ?? [],
        locale,
        labels: {
          title: t("portfolio.cv.pdfTitle"),
          experience: t("portfolio.cv.experience"),
          education: t("portfolio.cv.education"),
          skills: t("portfolio.cv.skills"),
          certificates: t("portfolio.cv.certificates"),
          present: t("portfolio.cv.present"),
          thesis: t("portfolio.cv.thesis"),
        },
      });
    } catch {
      setPdfFailed(true);
    } finally {
      setIsDownloadingPdf(false);
    }
  }

  useEffect(() => {
    let animationFrame = 0;
    const supportsScrollTimeline = window.CSS?.supports?.("animation-timeline", "scroll(root block)");

    const updateScrollState = () => {
      const activationLine = Math.min(window.innerHeight * 0.35, 280);
      const current = sectionsBottomUp.find((section) => {
        const element = document.getElementById(section);
        return element ? element.getBoundingClientRect().top <= activationLine : false;
      });
      const nextSection = current ?? "experience";

      const progressBar = progressRef.current;
      if (supportsScrollTimeline && progressBar) {
        const root = document.documentElement;
        const progress = calculateScrollProgress(window.scrollY, root.scrollHeight, root.clientHeight);
        const roundedProgress = String(Math.round(progress));
        if (progressBar.getAttribute("aria-valuenow") !== roundedProgress) {
          progressBar.setAttribute("aria-valuenow", roundedProgress);
        }
      }

      setActiveSection((previousSection) => previousSection === nextSection ? previousSection : nextSection);
    };

    const scheduleUpdate = () => {
      if (animationFrame) return;

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        updateScrollState();
      });
    };

    updateScrollState();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [isInitialLoading]);

  if (isInitialLoading) {
    return <PageState eyebrow="curriculum_vitae / 02" title={t("portfolio.common.loading")} />;
  }

  if (queries.every((query) => query.isError)) {
    return (
      <PageState
        eyebrow="curriculum_vitae / 02"
        title={t("portfolio.common.errorTitle")}
        message={t("portfolio.common.errorText")}
        action={{ label: t("portfolio.common.retry"), onClick: () => void Promise.all(queries.map((query) => query.refetch())) }}
      />
    );
  }

  return (
    <article className="content-page site-container">
      <PageIntro
        eyebrow="curriculum_vitae / 02"
        title={t("portfolio.cv.title")}
        aside={(
          <Button
            className="cv-download-button"
            onClick={() => void downloadPdf()}
            disabled={isDownloadingPdf}
            aria-busy={isDownloadingPdf}
          >
            <FileDown aria-hidden="true" />
            <span>{pdfFailed ? t("portfolio.cv.pdfRetry") : t("portfolio.cv.downloadPdf")}</span>
          </Button>
        )}
      />

      <nav className="section-nav" aria-label={t("portfolio.cv.sectionNavigation")}>
        {sections.map((section) => (
          <a
            className={activeSection === section ? "is-active" : undefined}
            key={section}
            href={`#${section}`}
            aria-current={activeSection === section ? "location" : undefined}
          >
            {t(`portfolio.cv.${section}`)}
          </a>
        ))}
        <ProgressBar
          rootRef={progressRef}
          className="cv-progress"
          label={t("portfolio.cv.progress")}
        />
      </nav>

      <section id="experience" className="linear-section">
        <SectionHeading label="// experience" title={t("portfolio.cv.experience")} />
        {work.isError ? <InlineError onRetry={() => void work.refetch()} /> : work.data?.length ? work.data.map((item) => (
          <div className="cv-row" key={item.id ?? `${item.company}-${item.startDate}`}>
            <div className="cv-meta">
              <span>{formatRange(item.startDate, item.endDate, locale, t("portfolio.cv.present"))}</span>
              <span>{item.location}</span>
            </div>
            <div className="cv-content">
              <h3>{item.position}</h3>
              <strong>{item.company}</strong>
              {item.description && <MarkdownContent>{item.description}</MarkdownContent>}
              {item.techStack && <code>{item.techStack}</code>}
            </div>
          </div>
        )) : <Empty />}
      </section>

      <section id="education" className="linear-section">
        <SectionHeading label="// education" title={t("portfolio.cv.education")} />
        {education.isError ? <InlineError onRetry={() => void education.refetch()} /> : education.data?.length ? education.data.map((item) => (
          <div className="cv-row" key={item.id ?? `${item.institution}-${item.startDate}`}>
            <div className="cv-meta">
              <span>{formatRange(item.startDate, item.endDate, locale, t("portfolio.cv.present"))}</span>
              <span>{item.location}</span>
            </div>
            <div className="cv-content">
              <h3>{item.degree}</h3>
              <strong>{item.institution}</strong>
              {item.thesis && <p><b>{t("portfolio.cv.thesis")}:</b> {item.thesis}</p>}
              {item.description && <MarkdownContent>{item.description}</MarkdownContent>}
            </div>
          </div>
        )) : <Empty />}
      </section>

      <section id="skills" className="linear-section">
        <SectionHeading label="// skills" title={t("portfolio.cv.skills")} />
        {skills.isError ? <InlineError onRetry={() => void skills.refetch()} /> : skills.data?.length ? skills.data.map((item) => (
          <div className="skill-row" key={item.id ?? item.category}>
            <h3>{item.category}</h3><code>{item.skillNames}</code>
          </div>
        )) : <Empty />}
      </section>

      <section id="certificates" className="linear-section">
        <SectionHeading label="// certificates" title={t("portfolio.cv.certificates")} />
        {certificates.isError ? <InlineError onRetry={() => void certificates.refetch()} /> : certificates.data?.length ? certificates.data.map((item) => (
          <div className="certificate-row" key={item.id ?? item.name}>
            <h3>{item.name}</h3><span>{item.issuer}</span>
            {item.url && <ExternalAnchor href={item.url}>{t("portfolio.cv.viewCertificate")}<ExternalLink aria-hidden="true" /></ExternalAnchor>}
          </div>
        )) : <Empty />}
      </section>
    </article>
  );
}

function Empty() {
  const { t } = useTranslation();
  return <InlineState>{t("portfolio.common.empty")}</InlineState>;
}

function InlineError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return <InlineState tone="error" action={{ label: t("portfolio.common.retry"), onClick: onRetry }}>{t("portfolio.common.sectionError")}</InlineState>;
}
