#!/usr/bin/env node
/**
 * Converte o export do banco do site anterior (Laravel, grifo.agency até dez/2026) no conteúdo
 * importado pela migração `legado-grifo-agency-conteudo` (src/lib/cms/seed.ts).
 *
 * Uso: node scripts/legado/converter.mjs <export.json> > src/lib/cms/legacy/grifo-agency.ts
 *
 * O export é um JSON { articles, portfolios, galleries, images, categories, ... } com as linhas das tabelas.
 * Regra: os slugs NÃO mudam. Título, descrição, imagem de SEO e data de publicação também são mantidos,
 * para que cada URL antiga continue respondendo com o mesmo conteúdo (SEO).
 */
import fs from 'node:fs';

const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const BLOG = '/src/uploads/blog/';
const PORT = '/src/uploads/portfolio/';

const decode = (s) =>
  String(s ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .trim();

/** Limpa o HTML do editor antigo sem mudar o texto: tira spans de estilo, corrige links relativos e embeds. */
function cleanHtml(html) {
  return String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/<span[^>]*>/gi, '')
    .replace(/<\/span>/gi, '')
    .replace(/\s(style|class|data-[\w-]+)="[^"]*"/gi, '')
    // links relativos do editor antigo (../../../blog, ../../blog/slug/) → caminhos absolutos do site
    .replace(/href="(?:\.\.\/)+(blog|contato|portfolio|servicos|quem-somos)(\/[^"]*)?"/gi, (_, p, rest) => `href="/${p}${(rest || '').replace(/\/$/, '')}"`)
    // link quebrado no texto original: http://https//open.spotify.com/...
    .replace(/https?:\/\/https?\/\//gi, 'https://')
    // YouTube no domínio sem cookies (permitido pela CSP do site)
    .replace(/https:\/\/www\.youtube\.com\/embed\//g, 'https://www.youtube-nocookie.com/embed/')
    // parágrafos vazios
    .replace(/<p>\s*(&nbsp;| )?\s*<\/p>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const toMs = (s) => new Date(s.replace(' ', 'T') + '-03:00').getTime();
const toDate = (s) => s.slice(0, 10);
const img = (base, file, alt) => (file ? { src: base + file, alt } : { src: '', alt: '' });

function articleCategory(a) {
  const t = `${a.title} ${a.keywords ?? ''}`.toLowerCase();
  if (/imobili|imóve|imove|lote|incorporad|construtora/.test(t)) return 'imobiliario';
  if (/tv|rádio|radio|campanha|comercia|publicidade|carnaval|olimp|namorados|burger|itaú|itau/.test(t)) return 'publicidade';
  return 'marketing';
}

const articles = src.articles.map((a) => {
  const title = decode(a.title);
  const excerpt = decode(a.excerpt).slice(0, 260);
  const tags = String(a.keywords ?? '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 12);
  return {
    slug: a.slug,
    title,
    published: a.status === 'published',
    publishedAt: toMs(a.created_at),
    data: {
      title,
      excerpt,
      category: articleCategory(a),
      tags,
      date: toDate(a.created_at),
      cover: img(BLOG, a.feature_image, title),
      body: cleanHtml(a.content),
    },
    seo: {
      title: decode(a.og_title) || title,
      description: decode(a.og_description) || excerpt,
      ...(a.og_image ? { ogImage: img(BLOG, a.og_image, title) } : {}),
    },
  };
});

const catName = Object.fromEntries(src.categories.map((c) => [c.id, c.name]));
// tipo do trabalho no site antigo → competência do site novo
const COMP = { 'Landing Page': ['tech'], 'Desenvolvimento de site': ['tech'], Branding: ['studios'], 'Criação de marca': ['studios'], 'Identidade visual': ['studios'], 'Redes Sociais': ['marketing'], 'Gestão de redes sociais': ['marketing'], 'Resultados Digitais': ['marketing'], Lançamentos: ['marketing'], Campanhas: ['marketing'] };

function sector(p) {
  const t = `${p.title} ${p.content_text ?? ''} ${p.seo_description ?? ''}`.toLowerCase();
  if (/residencial|imobili|imóve|imove|construtora|urbanismo|loteamento|empreendimento|lançamento|lancamento|apartament|condom|sky houses|incorporad/.test(t)) return 'imobiliario';
  if (/faculdade|universi|escola|educa|ensino|vestibular|alunos|uniceug/.test(t)) return 'educacao';
  return 'outros';
}

function behance(code) {
  const m = /behance\.net\/embed\/project\/(\d+)/.exec(code ?? '');
  if (!m) return '';
  return `<iframe src="https://www.behance.net/embed/project/${m[1]}?ilo0=1" title="Projeto no Behance" width="1200" height="900" loading="lazy" allowfullscreen></iframe>\n\n[Ver o projeto completo no Behance](https://www.behance.net/gallery/${m[1]}/projeto)`;
}

const galleryOf = (pid) => {
  const g = src.galleries.find((x) => x.type === 'portfolio' && Number(x.parent_id) === Number(pid));
  if (!g) return [];
  return src.images
    .filter((i) => Number(i.gallery_id) === Number(g.id))
    .sort((a, b) => Number(a.position) - Number(b.position) || a.id - b.id)
    .map((i) => ({ image: { src: `${PORT}galeria/${g.id}/${i.image_name}`, alt: decode(i.alt_text) || decode(i.image_title) || '' }, caption: '' }));
};

const cases = src.portfolios.map((p) => {
  const title = decode(p.title).replace(/\s{2,}/g, ' ');
  const text = cleanHtml(p.content_text);
  const embed = behance(p.behance_code);
  const gallery = galleryOf(p.id).map((g) => ({ ...g, image: { ...g.image, alt: g.image.alt || title } }));
  return {
    slug: p.slug,
    title,
    published: p.status === 'A',
    publishedAt: toMs(p.created_at),
    data: {
      title,
      client: '',
      sector: sector(p),
      competencies: COMP[catName[p.primary_category_id]] ?? [],
      year: '',
      summary: decode(p.seo_description).slice(0, 220),
      cover: img(PORT, p.featured_image, title),
      context: [text, embed].filter(Boolean).join('\n\n'),
      challenge: '',
      strategy: '',
      execution: '',
      results: '',
      gallery,
      credits: [],
      featured: false,
    },
    seo: {
      title: decode(p.seo_title) || title,
      description: decode(p.seo_description),
      ...(p.seo_image ? { ogImage: img(PORT, p.seo_image, title) } : {}),
    },
  };
});

process.stdout.write(
  `/* Gerado por scripts/legado/converter.mjs a partir do banco do site anterior (grifo.agency, Laravel) em ${new Date().toISOString().slice(0, 10)}.\n` +
    ` * Não editar à mão: o conteúdo é editável no painel depois de importado. Imagens em DATA_DIR/legado (servidas em /src/uploads/...). */\n` +
    `export type LegacyDoc = { slug: string; title: string; published: boolean; publishedAt: number; data: Record<string, unknown>; seo: Record<string, unknown> };\n\n` +
    `export const LEGACY_ARTICLES: LegacyDoc[] = ${JSON.stringify(articles, null, 1)};\n\n` +
    `export const LEGACY_CASES: LegacyDoc[] = ${JSON.stringify(cases, null, 1)};\n`,
);
