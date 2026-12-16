"use client";

import { useEffect, useRef, useState } from "react";
import { contactEmail, type PageContent } from "@/lib/content";
import { Icon } from "./SiteLinks";

export default function EmailContact({ copy, active, onSelect }: {
  copy: PageContent;
  active: boolean;
  onSelect: () => void;
}) {
  const address = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<"copied" | "manualCopy" | null>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copyAddress() {
    onSelect();
    try {
      await navigator.clipboard.writeText(contactEmail);
      setStatus("copied");
    } catch {
      if (address.current) window.getSelection()?.selectAllChildren(address.current);
      setStatus("manualCopy");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(null), 2600);
  }

  return (
    <div className="email-contact" onFocus={onSelect}
      onPointerEnter={event => { if (event.pointerType === "mouse") onSelect(); }}>
      <a className="btn btn--secondary" href={`mailto:${contactEmail}`} data-current={active}>
        <span>{copy.email}</span><span ref={address}>{contactEmail}</span><Icon name="mail" size={17} />
      </a>
      <button type="button" className="copy-email" onClick={copyAddress} title={copy.copyEmail} aria-label={copy.copyEmail}>
        <Icon name={status === "copied" ? "check" : "copy"} size={18} />
      </button>
      <span role="status" className="copy-message">{status && copy[status]}</span>
    </div>
  );
}
