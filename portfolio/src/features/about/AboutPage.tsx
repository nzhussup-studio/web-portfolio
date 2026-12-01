import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pause, Play, Sparkles, SquareTerminal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Language } from "@/app/preferences";
import { queryKeys } from "@/api";
import { Button } from "@/components/ui/button";
import { CodeLabel } from "@/components/ui/code-label";
import { DisplayTitle } from "@/components/ui/display-title";
import { Spinner } from "@/components/ui/spinner";
import profilePhoto from "./assets/nurik.jpeg";
import mountainsPhoto from "./assets/mountains.jpeg";
import forestPhoto from "./assets/forest.jpeg";
import { fetchSummary, SummaryWaitTimeoutError } from "./aboutApi";
import "./AboutPage.css";

type AboutPageProps = {
  language: Language;
};

export function AboutPage({ language }: AboutPageProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [requestedLanguage, setRequestedLanguage] = useState<Language | null>(null);
  const [visibleCharacters, setVisibleCharacters] = useState(0);
  const [paused, setPaused] = useState(false);
  const storyTrackRef = useRef<HTMLElement>(null);
  const requested = requestedLanguage === language;

  useEffect(() => {
    const track = storyTrackRef.current;
    const panel = track?.firstElementChild;
    if (!track || !panel) return;

    let frame: number | undefined;
    const updateStory = () => {
      frame = undefined;
      const { top } = track.getBoundingClientRect();
      const stickyOffset = Number.parseFloat(getComputedStyle(panel).top) || 0;
      const pinDistance = track.offsetHeight - panel.clientHeight;
      const progress = (stickyOffset - top) / Math.max(1, pinDistance);
      const scrollProgress = String(Math.max(0, Math.min(1, progress)));
      if (track.style.getPropertyValue("--story-progress") !== scrollProgress) {
        track.style.setProperty("--story-progress", scrollProgress);
      }
    };

    const scheduleUpdate = () => {
      frame ??= window.requestAnimationFrame(updateStory);
    };
    updateStory();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  const summary = useQuery({
    queryKey: queryKeys.about.summary(language),
    queryFn: ({ signal }) => fetchSummary(language, signal),
    enabled: requested,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    setRequestedLanguage(null);
    setVisibleCharacters(0);
    setPaused(false);
  }, [language]);

  useEffect(() => () => {
    void queryClient.cancelQueries({ queryKey: queryKeys.about.summary(language) });
  }, [language, queryClient]);

  useEffect(() => {
    if (!summary.data || paused || visibleCharacters >= summary.data.length) return;
    const timer = window.setTimeout(
      () => setVisibleCharacters((current) => current + 1),
      8,
    );
    return () => window.clearTimeout(timer);
  }, [paused, summary.data, visibleCharacters]);

  const isGenerating = requested && summary.isFetching;
  const isRevealing = Boolean(summary.data && visibleCharacters < summary.data.length);

  return (
    <article className="about-page site-container">
      <section className={`about-hero${requested ? " has-summary" : ""}`} aria-labelledby="about-title">
        <div className="about-copy">
          <CodeLabel tone="accent">hello.world / 01</CodeLabel>
          <DisplayTitle id="about-title" size="hero">{t("portfolio.about.title")}</DisplayTitle>
          <p className="hero-subtitle">{t("portfolio.about.subtitle")}</p>
          <div className="intro-copy">
            <p>{t("portfolio.about.intro1")}</p>
            <p>{t("portfolio.about.intro2")}</p>
          </div>
          <div className="summary-action">
            {!requested ? (
              <Button size="large" onClick={() => setRequestedLanguage(language)}>
                <Sparkles aria-hidden="true" />
                {t("portfolio.about.generate")}
              </Button>
            ) : isGenerating ? (
              <Button size="large" disabled aria-busy="true">
                <Spinner />
                {t("portfolio.about.generating")}
              </Button>
            ) : isRevealing ? (
              <Button size="large" onClick={() => setPaused((value) => !value)}>
                {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                {paused ? t("portfolio.about.resume") : t("portfolio.about.pause")}
              </Button>
            ) : (
              <Button
                size="large"
                onClick={() => {
                  setVisibleCharacters(0);
                  setPaused(false);
                  void summary.refetch();
                }}
              >
                <Sparkles aria-hidden="true" />
                {t("portfolio.about.regenerate")}
              </Button>
            )}
          </div>
        </div>

        <div className="about-aside">
          <figure className="profile-photo">
            <img src={profilePhoto} alt={t("portfolio.about.profileAlt")} />
            <figcaption>01 / nurzhanat.jpg</figcaption>
          </figure>
        </div>
      </section>

      {requested && (
        <section className="summary-output" aria-live="polite" aria-busy={summary.isFetching}>
          <CodeLabel tone="accent">ai.summary / live</CodeLabel>
          {summary.isPending && <p>{t("portfolio.about.loading")}</p>}
          {summary.isError && (
            <p className="error-text">
              {t(summary.error instanceof SummaryWaitTimeoutError
                ? "portfolio.about.timeout"
                : "portfolio.about.error")}
            </p>
          )}
          {summary.data && <p>{summary.data.slice(0, visibleCharacters)}</p>}
        </section>
      )}

      <section ref={storyTrackRef} className="story-track" aria-labelledby="story-title">
        <div className="story-grid">
          <header>
            <CodeLabel tone="accent">{"// the route here"}</CodeLabel>
            <h2 id="story-title">{t("portfolio.about.story.title")}</h2>
            <div className="story-route" aria-hidden="true">
              <span>01</span><i /><span>02</span>
            </div>
          </header>
          <div className="story-copy">
            <article>
              <span>{t("portfolio.about.story.then")}</span>
              <p>{t("portfolio.about.story.text1")}</p>
            </article>
            <article className="story-now">
              <span>{t("portfolio.about.story.now")}</span>
              <p>{t("portfolio.about.story.text2")}</p>
            </article>
          </div>
        </div>
      </section>

      <section className="beyond-grid">
        <div>
          <CodeLabel tone="accent">{"// beyond"}</CodeLabel>
          <h2>{t("portfolio.about.beyond.title")}</h2>
        </div>
        <div className="beyond-content">
          <div className="beyond-copy">
            <p>{t("portfolio.about.beyond.text1")}</p>
            <p>{t("portfolio.about.beyond.text2")}</p>
          </div>
          <div className="beyond-gallery">
            <figure className="beyond-photo beyond-photo-primary">
              <img src={mountainsPhoto} alt={t("portfolio.about.beyond.mountainAlt")} />
              <figcaption>01 / {t("portfolio.about.beyond.mountains")}</figcaption>
            </figure>
            <figure className="beyond-photo beyond-photo-secondary">
              <img src={forestPhoto} alt={t("portfolio.about.beyond.hikeAlt")} />
              <figcaption>02 / {t("portfolio.about.beyond.woods")}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <aside className="nerd-note" aria-label={t("portfolio.about.curious.title")}>
        <div>
          <CodeLabel tone="accent">{"// for the curious"}</CodeLabel>
          <h2>{t("portfolio.about.curious.title")}</h2>
        </div>
        <p>
          <SquareTerminal aria-hidden="true" />
          <span>{t("portfolio.about.curious.text")} <code>help</code>.</span>
        </p>
      </aside>
    </article>
  );
}
