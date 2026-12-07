import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 5 * 60 * 1000;
const origCache = new Map<string, { at: number; payload: Record<string, unknown> }>();

function isAllowedOriginUrl(rawUrl: string): URL | null {
  try {
    const u = new URL(rawUrl);
    if (!/^https?:$/.test(u.protocol)) return null;
    if (!/(^|\.)pusan\.ac\.kr$/i.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function sanitizeArticleHtml(rawHtml: string, baseOrigin: string): string {
  let html = rawHtml;
  // Remove scripts, styles, iframes, forms, object/embed tags
  html = html.replace(/<(script|style|iframe|object|embed|form|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "");
  // Remove inline event handlers (onclick, onerror, etc.)
  html = html.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Neutralize javascript: URLs
  html = html.replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  // Upgrade http://*.pusan.ac.kr to https://
  html = html.replace(/http:\/\/([a-z0-9.-]+\.pusan\.ac\.kr)/gi, "https://$1");
  // Convert root-relative /... src & href to absolute baseOrigin/...
  html = html.replace(/(src|href)=(["'])(\/[^"']*)\2/gi, `$1=$2${baseOrigin}$3$2`);
  // Remove excessive fixed widths on tables/images so mobile & modal layout never overflows
  html = html.replace(/width\s*:\s*\d+(?:\.\d+)?px;?/gi, "max-width:100%;");
  html = html.replace(/height\s*:\s*\d+(?:\.\d+)?px;?/gi, "");
  // Ensure external links open cleanly in new tab
  html = html.replace(/<a\s+/gi, '<a target="_blank" rel="noopener noreferrer" ');
  return html.trim();
}

function extractBalancedDiv(html: string, startRegex: RegExp): string {
  const m = startRegex.exec(html);
  if (!m) return "";
  const contentStart = m.index + m[0].length;
  let depth = 1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = contentStart;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html)) !== null) {
    if (match[0].startsWith("</")) {
      depth--;
      if (depth === 0) {
        return html.slice(contentStart, match.index);
      }
    } else if (!match[0].endsWith("/>")) {
      depth++;
    }
  }
  return "";
}

function extractAttachments(html: string, baseOrigin: string): { name: string; url: string }[] {
  const attachBlock = extractBalancedDiv(html, /<div\s+class=["']attachment["'][^>]*>/i);
  if (!attachBlock) return [];
  const results: { name: string; url: string }[] = [];
  const linkRe = /<a\s+[^>]*href=["']([^"']*download\.do[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(attachBlock)) !== null) {
    const rawHref = m[1].trim();
    const absUrl = rawHref.startsWith("/") ? `${baseOrigin}${rawHref}` : rawHref;
    const cleanName = m[2]
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    if (cleanName && !results.some((r) => r.url === absUrl)) {
      results.push({ name: cleanName, url: absUrl });
    }
  }
  return results;
}

function extractMeta(html: string): { postedAt?: string; author?: string } {
  const posted = html.match(/<span>작성일<\/span>\s*([0-9.\-]+)/i)?.[1]?.trim();
  const author = html.match(/<span>작성자<\/span>\s*([^<\n\r]+)/i)?.[1]?.trim();
  return { postedAt: posted, author };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const notice = await prisma.notice.findUnique({ where: { id } });
    if (!notice) {
      return NextResponse.json({ error: "공고를 찾을 수 없습니다." }, { status: 404 });
    }

    const urlObj = notice.url ? isAllowedOriginUrl(notice.url) : null;
    if (!urlObj) {
      return NextResponse.json({
        ok: true,
        source: "local",
        directUrl: notice.url || "",
        html: "",
        attachments: [],
        note: "외부 원문 URL이 없거나 직접 불러오기를 지원하지 않는 도메인입니다.",
      });
    }

    const cacheKey = `${id}|${urlObj.href}`;
    const hit = origCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return NextResponse.json(hit.payload);
    }

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(urlObj.href, {
        signal: ctl.signal,
        headers: {
          "User-Agent": "SWEI-On/1.0 (PNU AI Convergence Education Portal)",
          Accept: "text/html,application/xhtml+xml",
        },
        cache: "no-store",
      });
      clearTimeout(timer);

      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          directUrl: urlObj.href,
          error: `원문 페이지 응답 오류 (HTTP ${res.status})`,
        });
      }

      const rawPage = await res.text();
      const baseOrigin = `${urlObj.protocol}//${urlObj.host}`;

      // PNU K2Web CMS article body container is <div class="txt"> or <div class="artclView">
      const bodyRaw =
        extractBalancedDiv(rawPage, /<div\s+class=["']txt["'][^>]*>/i) ||
        extractBalancedDiv(rawPage, /<div\s+class=["'][^"']*artclView[^"']*["'][^>]*>/i);

      const safeHtml = bodyRaw ? sanitizeArticleHtml(bodyRaw, baseOrigin) : "";
      const attachments = extractAttachments(rawPage, baseOrigin);
      const meta = extractMeta(rawPage);

      const payload = {
        ok: true,
        source: "remote",
        directUrl: urlObj.href,
        html: safeHtml,
        attachments,
        meta,
      };
      origCache.set(cacheKey, { at: Date.now(), payload });
      return NextResponse.json(payload);
    } catch {
      clearTimeout(timer);
      return NextResponse.json({
        ok: false,
        directUrl: urlObj.href,
        error: "원문 서버 응답이 지연되고 있습니다. 상단 '새 창에서 원문 열기'를 이용해 주세요.",
      });
    }
  } catch (err) {
    console.error("[GET /api/public/notices/[id]/original]", err);
    return NextResponse.json({ error: "원문 불러오기 중 오류가 발생했습니다." }, { status: 500 });
  }
}
