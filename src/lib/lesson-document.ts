import { extractEmbeddedCss, sanitizeCss, sanitizeHtml } from '@/lib/sanitize-html';

export type LessonDocument = {
  html: string;
  css: string;
};

const SCOPE = '.lesson-document';

function decodeEntities(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = current
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&');
    if (next === current) break;
    current = next;
  }
  return current;
}

function hasEscapedHtmlTags(content: string): boolean {
  return /&lt;\/?[a-zA-Z!]/.test(content);
}

function unwrapEditorDocument(content: string): string {
  if (!hasEscapedHtmlTags(content)) return content;

  const text = content
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<\/?p[^>]*>/gi, '')
    .replace(/<\/?span[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n');
  return decodeEntities(text);
}

function linesToHtml(source: string): string {
  return source
    .split(/\n+/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      if (/^</.test(trimmed)) return trimmed;
      return `<p>${trimmed}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

function scopeCss(css: string): string {
  return css.replace(/([^{}]+)\{/g, (_match, rawSelectors: string) => {
    const scoped = rawSelectors
      .split(',')
      .map((selector) => {
        const trimmed = selector.trim();
        if (!trimmed || trimmed.startsWith('@')) return trimmed;
        const rewritten = trimmed
          .replace(/:root/g, SCOPE)
          .replace(/\bbody\b/g, SCOPE);
        if (
          rewritten === SCOPE ||
          rewritten.startsWith(`${SCOPE} `) ||
          rewritten.startsWith(`${SCOPE}.`) ||
          rewritten.startsWith(`${SCOPE}:`) ||
          rewritten.startsWith(`${SCOPE}#`)
        ) {
          return rewritten;
        }
        return `${SCOPE} ${rewritten}`;
      })
      .filter(Boolean)
      .join(', ');
    return `${scoped} {`;
  });
}

function extractStylesheetLinks(source: string): string {
  const links: string[] = [];
  const pattern = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const tag = match[0];
    if (!/rel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
    if (!/href\s*=\s*["']https:\/\//i.test(tag)) continue;
    links.push(tag.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, ''));
  }
  return links.join('');
}

function cleanLessonHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[\s\S]*?\2/gi, '');
}

function readMetaContent(tag: string): string {
  const contentAttr = tag.match(/\bcontent\s*=\s*("([^"]*)"|'([^']*)')/i);
  return decodeEntities(contentAttr?.[2] ?? contentAttr?.[3] ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Titre et description déjà présents dans une page HTML collée dans l'éditeur. */
export function extractLessonSeoDefaults(content: string): { title: string; description: string } {
  const source = unwrapEditorDocument(content || '').trim();
  if (!source) return { title: '', description: '' };

  const titleMatch = source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeEntities((titleMatch?.[1] || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

  const descriptionTag =
    source.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*>/i) ||
    source.match(/<meta\b[^>]*property\s*=\s*["']og:description["'][^>]*>/i);

  return {
    title,
    description: descriptionTag ? readMetaContent(descriptionTag[0]) : '',
  };
}

export function prepareLessonDocument(content: string): LessonDocument | null {
  if (!content) return null;
  let source = unwrapEditorDocument(content).trim();
  if (!source) return null;

  const isDocument = /^<!DOCTYPE/i.test(source) || /^<html[\s>]/i.test(source);
  const hasStyle = /<style\b/i.test(source);
  const wasEscaped = hasEscapedHtmlTags(content);
  if (!isDocument && !hasStyle && !wasEscaped) {
    return null;
  }

  if (wasEscaped && !isDocument) {
    source = linesToHtml(source);
  }

  const css = scopeCss(sanitizeCss(extractEmbeddedCss(source)));
  const bodyMatch = source.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const rawBody = bodyMatch?.[1] ?? source.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '');
  const body = `${extractStylesheetLinks(source)}${cleanLessonHtml(rawBody)}`.trim();
  if (!body && !css) return null;

  return { html: body, css };
}

export function prepareExplanationContent(content: string): LessonDocument | null {
  if (!content?.trim()) return null;

  const fromDocument = prepareLessonDocument(content);
  if (fromDocument) {
    return {
      html: sanitizeHtml(fromDocument.html),
      css: fromDocument.css,
    };
  }

  const html = sanitizeHtml(content).trim();
  const css = sanitizeCss(extractEmbeddedCss(content));
  if (!html && !css) return null;
  return { html, css: css ? scopeCss(css) : '' };
}
