"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5 marker:text-nebula">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5 marker:text-nebula">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
  h1: ({ children }) => <h3 className="mb-2 mt-4 text-base font-semibold text-fg first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-2 mt-4 text-base font-semibold text-fg first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="mb-1.5 mt-3 font-semibold text-fg first:mt-0">{children}</h4>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-nebula underline underline-offset-2">
      {children}
    </a>
  ),
  // Las imágenes no se cargan solas: una URL externa podría filtrar datos del chat a su servidor.
  img: ({ src, alt }) =>
    typeof src === "string" && /^https?:\/\//.test(src) ? (
      <a href={src} target="_blank" rel="noopener noreferrer" className="font-medium text-nebula underline underline-offset-2">
        {alt || "Ver imagen"}
      </a>
    ) : (
      <span>{alt}</span>
    ),
  code: ({ children, className }) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded bg-deep/70 px-1.5 py-0.5 font-mono text-[0.9em] text-nebula">{children}</code>
    ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-xl border border-nebula/15 bg-deep/80 p-3 font-mono text-sm leading-relaxed text-fg">{children}</pre>
  ),
  blockquote: ({ children }) => <blockquote className="my-2 border-l-2 border-pulse/60 pl-3 text-fg/85">{children}</blockquote>,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-nebula/15">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-nebula/20 bg-abyss/70 px-3 py-2 text-left font-semibold text-fg">{children}</th>,
  td: ({ children }) => <td className="border-b border-nebula/10 px-3 py-2 align-top">{children}</td>,
  hr: () => <hr className="my-4 border-nebula/15" />,
};

export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  );
}
