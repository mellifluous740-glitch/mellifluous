import React, { useMemo } from 'react';

export interface RichTextRendererProps {
  content: string;
  className?: string;
  indentParagraphs?: boolean;
}

/**
 * Strips all HTML and BBCode/Markdown tags for plain-text excerpts
 * (used for StoryCard, SearchModal preview, NotificationBell, etc.)
 * Strictly ensures no raw tags like <div> or <span id="..."> ever leak!
 */
export function stripRichText(text?: string | null): string {
  if (!text) return '';
  let s = text;

  // 1. First strip ruby annotation notes (<rt>...</rt>) and custom tags
  s = s.replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '');
  s = s.replace(/\[ruby=[^\]]*\]([\s\S]*?)\[\/ruby\]/gi, '$1');
  s = s.replace(/\[size=[^\]]*\]([\s\S]*?)\[\/size\]/gi, '$1');

  // 2. Strip escaped HTML entity tags (e.g. &lt;div...&gt; or &lt;span id=...&gt;)
  s = s.replace(/&lt;[^&>]+&gt;/gi, ' ');
  s = s.replace(/&lt;\/?[a-zA-Z0-9_-]+.*?&gt;/gi, ' ');

  // 3. Strip regular HTML tags (including multiline with any attributes)
  s = s.replace(/<[^>]+>/g, ' ');

  // 4. Strip any stray/unclosed HTML opening or closing tags like <span id="...", <div, </div
  s = s.replace(/<\/?(?:div|span|p|br|hr|h[1-6]|table|tr|td|th|ul|ol|li|b|i|u|s|em|strong|a|img|blockquote|mark|ruby|rt)\b[^>]*>?/gi, ' ');
  s = s.replace(/&lt;\/?(?:div|span|p|br|hr|h[1-6]|table|tr|td|th|ul|ol|li|b|i|u|s|em|strong|a|img|blockquote|mark|ruby|rt)\b[^&]*(&gt;)?/gi, ' ');
  s = s.replace(/\b(?:id|class|style|dir|data-[a-zA-Z0-9_-]+)="[^"]*"/gi, ' ');

  // 5. Strip BBCode tags
  s = s.replace(/\[\/?(?:center|right|left|justify|indent|quote|heading|h[1-6]|b|i|u|s|mark|ruby|rt|size|sup|sub)[^\]]*\]/gi, ' ');

  // 6. Strip markdown markers
  s = s.replace(/\*\*\*([^*]+?)\*\*\*/g, '$1');
  s = s.replace(/\*\*([^*]+?)\*\*/g, '$1');
  s = s.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '$1');
  s = s.replace(/~~([^~]+?)~~/g, '$1');
  s = s.replace(/==([^=]+?)==/g, '$1');

  // 7. Clean HTML entities
  s = s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '')
    .replace(/&gt;/gi, '');

  // 8. Final clean up of dangling angle brackets or half-cut tags at the boundary
  s = s.replace(/<[a-zA-Z0-9_-]+(?:\s+[^>]*)?$/g, '');
  s = s.replace(/^[^<]*>/g, '');

  // 9. Normalize whitespace
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Sanitizes arbitrary HTML to prevent malicious XSS and cleans out
 * intrusive copied DevTools / browser inspector styles that break reader customization,
 * while safely preserving author-intended styles like font-size, text-align, and text-indent.
 */
function sanitizeHtml(html: string): string {
  if (!html) return '';
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript\s*:/gi, '');

  // Strip devtools / angular / web clipper / AI response attributes
  s = s.replace(/\s*_ngcontent-[a-zA-Z0-9_-]+="[^"]*"/g, '');
  s = s.replace(/\s*inline-copy-host(?:=""|)/g, '');
  s = s.replace(/\s*aria-busy="[^"]*"/g, '');
  s = s.replace(/\s*aria-live="[^"]*"/g, '');
  s = s.replace(/\s*dir="ltr"/g, '');
  s = s.replace(/\s*data-path-to-node="[^"]*"/g, '');
  s = s.replace(/\s*id="(?:model-response-|conversation-turn-|turn-)[^"]*"/gi, '');
  s = s.replace(/\s*id="[^"]*response[^"]*"/gi, '');
  s = s.replace(/\s*class="[^"]*markdown-main-panel[^"]*"/g, '');

  // Clean intrusive inline styles (e.g. animation, line-height, hardcoded color: rgb, font-family),
  // but explicitly PRESERVE author font-size, text-align, and text-indent.
  s = s.replace(/style="([^"]*)"/gi, (match, styleContent) => {
    let cleaned = styleContent
      .replace(/animation[^;]+;?/gi, '')
      .replace(/font-family[^;]+;?/gi, '')
      .replace(/line-height[^;]+;?/gi, '')
      .replace(/color:\s*rgb\([^)]+\);?/gi, '')
      .replace(/fill:[^;]+;?/gi, '')
      .replace(/background-color:\s*rgba\(0,\s*0,\s*0,\s*0\);?/gi, '')
      .trim();
    if (!cleaned || cleaned === ';') return '';
    return `style="${cleaned}"`;
  });
  s = s.replace(/\s*style=""/gi, '');

  return s;
}

/**
 * Converts BBCode, Markdown, and custom tags into semantic HTML.
 * By default, indentParagraphs is FALSE (user explicitly requested no automatic indentation).
 */
export function formatRichTextToHtml(raw?: string | null, indentParagraphs = false): string {
  if (!raw || !raw.trim()) return '';

  let text = sanitizeHtml(raw.trim());

  // 1. Convert Flower Divider (❀ ❀ ❀)
  text = text.replace(
    /(?:^|\n)\s*❀\s*❀\s*❀\s*(?:$|\n)/g,
    '\n<div class="my-6 text-center text-pink-500 dark:text-pink-400 font-serif text-lg tracking-widest select-none">❀ ❀ ❀</div>\n'
  );

  // 2. Convert BBCode block tags (allowing multiline content)
  text = text.replace(/\[center\]([\s\S]*?)\[\/center\]/gi, (_, inner) => {
    return `<div style="text-align: center;" class="my-3 font-medium">${inner.trim().replace(/\n/g, '<br/>')}</div>`;
  });
  text = text.replace(/\[right\]([\s\S]*?)\[\/right\]/gi, (_, inner) => {
    return `<div style="text-align: right;" class="my-3">${inner.trim().replace(/\n/g, '<br/>')}</div>`;
  });
  text = text.replace(/\[left\]([\s\S]*?)\[\/left\]/gi, (_, inner) => {
    return `<div style="text-align: left;" class="my-3">${inner.trim().replace(/\n/g, '<br/>')}</div>`;
  });
  text = text.replace(/\[justify\]([\s\S]*?)\[\/justify\]/gi, (_, inner) => {
    return `<div style="text-align: justify;" class="my-3">${inner.trim().replace(/\n/g, '<br/>')}</div>`;
  });
  // Indent (explicit indentation requested by author using indent tool)
  text = text.replace(/\[indent\]([\s\S]*?)\[\/indent\]/gi, (_, inner) => {
    return `<div style="text-indent: 2.2rem;" class="my-3">${inner.trim().replace(/\n/g, '<br/>')}</div>`;
  });
  // Blockquote
  text = text.replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, (_, inner) => {
    return `<blockquote class="my-3 pl-4 sm:pl-5 py-2 border-l-3 border-pink-400 rounded-r-xl italic text-sm sm:text-base">${inner.trim().replace(/\n/g, '<br/>')}</blockquote>`;
  });
  // Headings
  text = text.replace(/\[(?:h[1-3]|heading)\]([\s\S]*?)\[\/(?:h[1-3]|heading)\]/gi, (_, inner) => {
    return `<h3 class="font-bold text-base sm:text-lg text-inherit my-3 pb-1 border-b border-current/20">${inner.trim()}</h3>`;
  });

  // Markdown block headings
  text = text.replace(/^### (.*$)/gim, '<h3 class="font-bold text-base sm:text-lg text-inherit my-3 pb-1 border-b border-current/20">$1</h3>');
  text = text.replace(/^## (.*$)/gim, '<h2 class="font-bold text-lg sm:text-xl text-inherit my-3.5 pb-1.5 border-b border-current/20">$1</h2>');
  text = text.replace(/^# (.*$)/gim, '<h1 class="font-bold text-xl sm:text-2xl text-inherit my-4 pb-2 border-b border-current/20">$1</h1>');
  text = text.replace(/^> (.*$)/gim, '<blockquote class="my-3 pl-4 sm:pl-5 py-2 border-l-3 border-pink-400 rounded-r-xl italic text-sm sm:text-base">$1</blockquote>');

  // 3. Inline formatting
  // Bold + Italic: ***text***
  text = text.replace(/\*\*\*([^*]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // Bold: **text** or [b]text[/b]
  text = text.replace(/\*\*([^*]+?)\*\*/g, '<strong class="font-bold text-inherit">$1</strong>');
  text = text.replace(/\[b\]([\s\S]+?)\[\/b\]/gi, '<strong class="font-bold text-inherit">$1</strong>');
  // Italic: *text* or [i]text[/i]
  text = text.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '<em class="italic">$1</em>');
  text = text.replace(/\[i\]([\s\S]+?)\[\/i\]/gi, '<em class="italic">$1</em>');
  // Underline: [u]text[/u]
  text = text.replace(/\[u\]([\s\S]+?)\[\/u\]/gi, '<u class="underline underline-offset-3 decoration-pink-400">$1</u>');
  // Strikethrough: ~~text~~ or [s]text[/s]
  text = text.replace(/~~([^~]+?)~~/g, '<del class="line-through opacity-60">$1</del>');
  text = text.replace(/\[s\]([\s\S]+?)\[\/s\]/gi, '<del class="line-through opacity-60">$1</del>');
  // Highlight: ==text== or [mark]text[/mark]
  text = text.replace(/==([^=]+?)==/g, '<mark class="bg-pink-100 dark:bg-pink-950/60 text-inherit px-1 rounded-sm">$1</mark>');
  text = text.replace(/\[mark\]([\s\S]+?)\[\/mark\]/gi, '<mark class="bg-pink-100 dark:bg-pink-950/60 text-inherit px-1 rounded-sm">$1</mark>');

  // Font size: [size=18px]text[/size] or [size=18]text[/size] or [size=1.2em]text[/size]
  text = text.replace(/\[size=([0-9]+(?:px|em|rem|%)?)\]([\s\S]+?)\[\/size\]/gi, (_, size, inner) => {
    const finalSize = /^[0-9]+$/.test(size) ? `${size}px` : size;
    return `<span style="font-size: ${finalSize};" class="custom-font-size">${inner}</span>`;
  });

  // Superscript: [sup]text[/sup] (Chữ nhỏ trên đầu: m², m³, x², chú thích số ¹)
  text = text.replace(/\[sup\]([\s\S]+?)\[\/sup\]/gi, '<sup class="superscript-text">$1</sup>');
  // Subscript: [sub]text[/sub] (Chữ nhỏ phía dưới: H₂O)
  text = text.replace(/\[sub\]([\s\S]+?)\[\/sub\]/gi, '<sub class="subscript-text">$1</sub>');

  // Translator Ruby / Furigana Annotation (nếu có):
  // Format 1: BBCode [ruby=ghi chú trên đầu]từ gốc[/ruby]
  text = text.replace(/\[ruby=([^\]]+)\]([\s\S]+?)\[\/ruby\]/gi, (_, note, word) => {
    const cleanNote = note.trim();
    const cleanWord = word.trim();
    return `<ruby class="translator-ruby font-inherit" title="Giải nghĩa: ${cleanNote}">${cleanWord}<rt class="ruby-text">${cleanNote}</rt></ruby>`;
  });

  // Format 2: Native HTML <ruby> tags, ensure styling & tooltip accessibility
  text = text.replace(/<ruby(?![^>]*class=)([^>]*)>([\s\S]*?)<\/ruby>/gi, '<ruby class="translator-ruby font-inherit"$1>$2</ruby>');
  text = text.replace(/<rt(?![^>]*class=)([^>]*)>([\s\S]*?)<\/rt>/gi, '<rt class="ruby-text"$1>$2</rt>');

  // 4. Clean up any remaining/unclosed stray BBCode tags so they NEVER leak as raw text!
  text = text.replace(/\[\/?(?:center|right|left|justify|indent|quote|heading|h[1-6]|b|i|u|s|mark|ruby|rt|size|sup|sub)\]/gi, '');

  // 5. Structure paragraphs and line breaks:
  // If the content is already fully wrapped in HTML blocks (<p>, <div, <blockquote, <h[1-6]), preserve it cleanly.
  const hasHtmlBlocks = /^<(?:p|div|blockquote|h[1-6]|ul|ol|table)[\s>]/i.test(text.trim());

  if (hasHtmlBlocks) {
    return text;
  }

  // Otherwise, split by double newlines into paragraphs
  const blocks = text.split(/\n{2,}/);
  const formattedBlocks = blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return '';

    // If it starts with a block-level HTML tag (div, blockquote, h1-6, hr), keep as block
    if (/^<(?:div|blockquote|h[1-6]|p|hr)/i.test(trimmed)) {
      return trimmed;
    }

    // Normal paragraph:
    // Do NOT lock line-height here so reader line-height toggle controls it!
    const indentClass = indentParagraphs ? 'indent-6 sm:indent-8' : 'indent-0';
    const withBr = trimmed.replace(/\n/g, '<br/>');
    const watermark = (idx > 0 && idx % 4 === 0)
      ? '<span class="anti-bot-watermark" aria-hidden="true" style="display:none!important;font-size:0;line-height:0;height:0;width:0;opacity:0;overflow:hidden;position:absolute;">[Bản dịch độc quyền của Mellifluous - better and better. Nghiêm cấm reup!]</span>'
      : '';

    return `<p class="${indentClass} my-3 sm:my-4">${withBr}${watermark}</p>`;
  });

  return formattedBlocks.filter(Boolean).join('\n');
}

/**
 * Backward compatibility helper for inline content rendering
 */
export function renderInlineContent(text: string): React.ReactNode {
  if (!text) return null;
  const html = formatRichTextToHtml(text, false);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * RichTextRenderer component:
 * Renders rich text formatted with HTML, BBCode, or Markdown.
 * Defaults to indentParagraphs={false} as requested (no automatic indentation).
 */
export const RichTextRenderer: React.FC<RichTextRendererProps> = ({
  content,
  className = '',
  indentParagraphs = false,
}) => {
  const htmlContent = useMemo(() => {
    return formatRichTextToHtml(content, indentParagraphs);
  }, [content, indentParagraphs]);

  if (!htmlContent) {
    return null;
  }

  return (
    <div
      className={`rich-text-content break-words [word-break:break-word] overflow-hidden max-w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: htmlContent }}
    />
  );
};
