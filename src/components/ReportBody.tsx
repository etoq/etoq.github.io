import type { ReactNode } from "react";
import { localPath } from "@/lib/config";
import { CopyCode, ZoomImage } from "./ReaderControls";

export interface Article {
  title: string;
  intro: ReactNode;
  sections: { id: string; title: string; body: ReactNode }[];
}

const labels = {
  c: "Псевдокод",
  bash: "Bash",
  ini: "systemd",
  asm: "x86-64",
  text: "Вывод",
  yara: "YARA",
};

// Tokenize once during static export. Code stays plain text for selection and copying.
const tokens = /(\/\*.*?\*\/|"(?:\\.|[^"\\])*"|\b(?:SIG[A-Z]+|E[A-Z]{2,})\b|\b(?:if|do|while|return|else|rule|strings|condition|and)\b|\b\w+(?=\()|\b(?:0x[\da-fA-F]+|\d+)\b)/g;

function highlight(text: string) {
  return text.split(tokens).map((token, i) => {
    if (i % 2 === 0) return token;
    const type = token.startsWith("/*") ? "comment"
      : token.startsWith('"') ? "string"
      : /^[0-9]/.test(token) ? "value"
      : /^(SIG|E)[A-Z]+$/.test(token) ? "error"
      : "call";
    return <span key={i} className={type}>{token}</span>;
  });
}

export function CodeBlock({ language, children }: { language: keyof typeof labels; children: string }) {
  return (
    <div className="snippet">
      <div className="snippet-head">
        <span>{labels[language]}</span>
        <CopyCode />
      </div>
      <pre><code>{highlight(children)}</code></pre>
    </div>
  );
}

interface FigureProps {
  file: string;
  caption: string;
  width: number;
  height: number;
}

export function Figure({ file, caption, width, height }: FigureProps) {
  return (
    <figure>
      <figcaption>{caption}</figcaption>
      <ZoomImage src={localPath("/rekoobe/" + file)} caption={caption} width={width} height={height} />
    </figure>
  );
}
