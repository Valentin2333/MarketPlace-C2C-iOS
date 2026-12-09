import { createHighlighter } from "shiki";

const LANGUAGES = [
  "typescript",
  "tsx",
  "javascript",
  "json",
  "jsonc",
  "bash",
  "shell",
  "yaml",
  "sql",
  "diff",
  "markdown",
  "css",
  "html",
] as const;

const THEME = "github-light";

export type Highlight = (code: string, lang: string) => string | undefined;

export async function createHighlight(): Promise<Highlight> {
  const highlighter = await createHighlighter({
    themes: [THEME],
    langs: [...LANGUAGES],
  });
  const loaded = new Set(highlighter.getLoadedLanguages());
  return (code, lang) => {
    const language = lang.toLowerCase();
    if (!loaded.has(language)) return undefined;
    return highlighter.codeToHtml(code, { lang: language, theme: THEME });
  };
}
