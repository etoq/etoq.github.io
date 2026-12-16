"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./SiteLinks";

export function CopyCode() {
  const [message, setMessage] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(button: HTMLButtonElement) {
    const code = button.closest(".snippet")?.querySelector("code");
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent ?? "");
      setMessage("Скопировано");
    } catch {
      const selection = window.getSelection();
      selection?.selectAllChildren(code);
      setMessage("Скопируйте вручную");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 2200);
  }

  return (
    <button className="copy-code" type="button" onClick={event => copy(event.currentTarget)} aria-label="Скопировать код">
      <span role="status">{message}</span>
      <Icon name={message === "Скопировано" ? "check" : "copy"} size={18} />
    </button>
  );
}

interface PictureProps {
  src: string;
  caption: string;
  width: number;
  height: number;
}

export function ZoomImage({ src, caption, width, height }: PictureProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <a className="zoom-image" href={src} aria-label={`Увеличить. ${caption}`}
        onClick={event => {
          if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || !dialog.current?.showModal) return;
          event.preventDefault();
          setLoaded(true);
          dialog.current.showModal();
        }}>
        <img src={src} alt={caption} width={width} height={height} loading="lazy" decoding="async" />
        <Icon name="zoom" size={18} />
      </a>
      <dialog ref={dialog} aria-label={caption} onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        {loaded && (
          <div className="zoom-scroll">
            <img src={src} alt={caption} width={width * 2} height={height * 2} />
          </div>
        )}
      </dialog>
    </>
  );
}

type Heading = { id: string; title: string };

export function Contents({ headings }: { headings: Heading[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [visible, setVisible] = useState(headings[0].id);
  const [atEnd, setAtEnd] = useState(false);
  const current = atEnd ? headings[headings.length - 1].id : visible;
  const number = headings.findIndex(heading => heading.id === current) + 1;
  const position = (
    <span className="contents-position">
      <span className="sr-only">Раздел {number} из {headings.length}</span>
      <span aria-hidden="true">{number} / {headings.length}</span>
    </span>
  );

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>(".prose > section");
    if (typeof IntersectionObserver === "undefined") return;
    // A short final section can reach the bottom of the page before it reaches the top.
    const footer = document.querySelector(".reader .footer");
    const end = new IntersectionObserver(([entry]) => setAtEnd(entry.isIntersecting));
    if (footer) end.observe(footer);

    // Intersect at a narrow line just below the sticky navigation.
    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      // Match anchor placement even when the tablet also has a sticky contents bar.
      const inset = parseFloat(getComputedStyle(sections[0]).scrollMarginTop);
      const line = Math.min(window.innerHeight - 2, inset + 12);
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) setVisible(entry.target.id);
        }
      }, { rootMargin: `-${line}px 0px -${window.innerHeight - line - 2}px 0px` });
      sections.forEach(section => observer.observe(section));
    }
    observe();
    window.addEventListener("resize", observe);
    return () => {
      end.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, []);

  useEffect(() => {
    const nav = list.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !active || nav.scrollHeight <= nav.clientHeight) return;
    const top = active.offsetTop;
    if (top < nav.scrollTop || top + active.offsetHeight > nav.scrollTop + nav.clientHeight) {
      nav.scrollTop = top - nav.clientHeight / 2;
    }
  }, [current]);

  useEffect(() => {
    const details = menu.current;
    if (!details) return;
    function dismiss(event: Event) {
      if (details?.open && !details.contains(event.target as Node)) details.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  const links = headings.map(({ id, title }) => (
    <li key={id}>
      <a href={`#${id}`} aria-current={id === current ? "location" : undefined}
        onClick={() => { if (menu.current) menu.current.open = false; }}>
        {title}
      </a>
    </li>
  ));
  return (
    <nav className="contents" aria-label="Содержание">
      <p>Содержание {position}</p>
      <ol ref={list}>{links}</ol>
      <details ref={menu} onToggle={event => {
        const details = event.currentTarget;
        if (!details.open) return;
        const active = details.querySelector<HTMLElement>('[aria-current="location"]');
        const nav = details.querySelector("ol");
        if (nav && active) nav.scrollTop = active.offsetTop - (nav.clientHeight - active.offsetHeight) / 2;
      }} onKeyDown={event => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }} onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}>
        <summary>
          <Icon name="contents" size={18} /> Содержание {position}<Icon name="down" size={16} />
          <span className="contents-progress" aria-hidden="true" style={{ transform: `scaleX(${number / headings.length})` }} />
        </summary>
        <ol>{links}</ol>
      </details>
    </nav>
  );
}
