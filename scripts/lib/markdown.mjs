import katex from 'katex';
import MarkdownIt from 'markdown-it';
import { parse } from 'yaml';

/** The macros of the profile studybraid-math/1, copied from the editor contracts of the application. */
const MACROS = {
  '\\R': '\\mathbb{R}', '\\N': '\\mathbb{N}', '\\Z': '\\mathbb{Z}', '\\Q': '\\mathbb{Q}', '\\C': '\\mathbb{C}', '\\E': '\\mathbb{E}',
  '\\Var': '\\operatorname{Var}', '\\Cov': '\\operatorname{Cov}',
  '\\argmax': '\\operatorname*{arg\\,max}', '\\argmin': '\\operatorname*{arg\\,min}',
  '\\d': '\\mathrm{d}', '\\abs': '\\left|#1\\right|', '\\norm': '\\left\\lVert#1\\right\\rVert',
  '\\qty': '#1\\ \\mathrm{#2}', '\\unit': '\\mathrm{#1}',
};

/** Addresses that the lesson page uses for its own sections. */
const RESERVED = ['main', 'practice', 'sources', 'review'];
const CALLOUT = /^\[!([A-Za-z]+)\](?:[ \t]+(.+))?$/;

const md = new MarkdownIt({ html: true, typographer: false });
// Links are checked in checkTokens, so that a bad one is reported and not shown as text.
md.validateLink = () => true;

md.inline.ruler.before('escape', 'math', (state, silent) => {
  const { src, pos, posMax } = state;
  if (src[pos] !== '$' || pos + 1 >= posMax || /[\s$]/.test(src[pos + 1])) return false;
  let end = pos + 1;
  for (; end < posMax; end += 1) {
    if (src[end] === '\\') end += 1;
    else if (src[end] === '$') break;
  }
  // As in the knowledge format: "$5 and $6" is money, not a formula.
  if (end >= posMax || /\s/.test(src[end - 1]) || /\d/.test(src[end + 1] ?? '')) return false;
  if (!silent) state.push('math_inline', 'math', 0).content = src.slice(pos + 1, end);
  state.pos = end + 1;
  return true;
});

md.block.ruler.before('fence', 'math_block', (state, start, last, silent) => {
  const line = (n) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]).trim();
  if (state.sCount[start] - state.blkIndent >= 4 || !line(start).startsWith('$$')) return false;
  if (silent) return true;
  const first = line(start).slice(2);
  const parts = [];
  let next = start;
  let closed = false;
  if (first.endsWith('$$') && first.length > 2) {
    parts.push(first.slice(0, -2));
    closed = true;
  } else {
    parts.push(first);
    for (next = start + 1; next < last; next += 1) {
      const text = line(next);
      if (text.endsWith('$$')) {
        parts.push(text.slice(0, -2));
        closed = true;
        break;
      }
      parts.push(text);
    }
  }
  if (!closed) state.env.problem('a formula never ends');
  state.line = Math.min(next + 1, last);
  Object.assign(state.push('math_block', 'math', 0), { content: parts.join('\n').trim(), block: true, map: [start, state.line] });
  return true;
}, { alt: ['paragraph', 'blockquote', 'list'] });

md.core.ruler.after('block', 'callout', ({ tokens }) => {
  tokens.forEach((open, i) => {
    if (open.type !== 'blockquote_open' || tokens[i + 2]?.type !== 'inline') return;
    const [first, ...rest] = tokens[i + 2].content.split('\n');
    const header = first.match(CALLOUT);
    if (!header) return;
    const close = tokens.findIndex((t, at) => at > i && t.type === 'blockquote_close' && t.level === open.level);
    open.tag = 'aside';
    tokens[close].tag = 'aside';
    open.attrSet('class', 'callout');
    open.meta = { title: header[2] ?? header[1][0].toUpperCase() + header[1].slice(1).toLowerCase() };
    tokens[i + 2].content = rest.join('\n');
    if (rest.length === 0) for (const t of tokens.slice(i + 1, i + 4)) t.hidden = true;
  });
});

function mathml(source, displayMode, env) {
  try {
    const out = katex.renderToString(source, {
      output: 'mathml', displayMode, macros: { ...MACROS }, maxExpand: 1000, maxSize: 20, trust: false, strict: 'error', throwOnError: true,
    });
    const math = out.slice(out.indexOf('<math'), out.lastIndexOf('</math>') + 7);
    if (/\sstyle=/.test(math)) env.problem(`the formula "${source}" needs an inline style, which the site blocks`);
    return math;
  } catch (error) {
    env.problem(`the formula "${source}" is not valid: ${error.message}`);
    return '';
  }
}

const rules = md.renderer.rules;
const plain = (tokens, i, options, env, self) => self.renderToken(tokens, i, options);
rules.math_inline = (tokens, i, options, env) => mathml(tokens[i].content, false, env);
rules.math_block = (tokens, i, options, env) =>
  `<div class="formula" tabindex="0" role="region" aria-label="Formula">${mathml(tokens[i].content, true, env)}</div>\n`;
rules.blockquote_open = (tokens, i, options, env, self) => {
  const { meta } = tokens[i];
  return meta ? `<aside class="callout"><p class="callout-title">${md.utils.escapeHtml(meta.title)}</p>\n` : plain(tokens, i, options, env, self);
};
rules.table_open = () => '<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table class="table">\n';
rules.table_close = () => '</table></div>\n';
// Column alignment would be an inline style, which the site blocks.
for (const cell of ['th_open', 'td_open']) {
  rules[cell] = (tokens, i, options, env, self) => {
    tokens[i].attrs = null;
    return plain(tokens, i, options, env, self);
  };
}

function checkTokens(tokens, env) {
  for (const token of tokens) {
    if (token.type.startsWith('html_')) env.problem(`HTML is not allowed: ${token.content.trim()}`);
    if (token.type === 'image') env.problem('an image is not supported yet');
    if (token.type === 'fence' && token.info.startsWith('figure') && token.level > 0) env.problem('a figure must stand on its own');
    if (token.type === 'link_open') {
      const href = token.attrGet('href');
      const lesson = href.match(/^([a-z0-9-]+)\.md$/)?.[1];
      if (lesson && env.lessons.has(lesson)) token.attrSet('href', `/library/${lesson}`);
      else if (!/^https:\/\/[^\s/]+/.test(href)) env.problem(`the link ${href} is neither a lesson nor an HTTPS address`);
    }
    if (token.children) checkTokens(token.children, env);
  }
}

const slugify = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');

/** Turns a lesson body into sections. Reports problems through `problem` and goes on. */
export function sections(body, { lessons, checkGroups, problem }) {
  const env = { lessons, problem };
  const tokens = md.parse(body, env);
  checkTokens(tokens, env);
  const result = [];
  let run = [];
  const flush = () => {
    if (run.length === 0) return;
    const html = md.renderer.render(run, md.options, env).trim();
    if (result.length === 0) problem('a lesson must start with a heading of level 2');
    else if (html) result.at(-1).blocks.push({ kind: 'html', html });
    run = [];
  };
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type === 'heading_open' && token.tag === 'h1') problem('heading level 1 is the lesson title, use level 2');
    if (token.type === 'heading_open' && token.tag === 'h2' && token.level === 0) {
      flush();
      const title = tokens[i + 1].children.map((t) => t.content).join('').trim();
      const id = slugify(title);
      if (RESERVED.includes(id)) problem(`the section name "${id}" is reserved`);
      if (result.some((s) => s.id === id)) problem(`the section "${id}" exists twice`);
      result.push({ id, title, blocks: [] });
      i += 2;
    } else if (token.type === 'fence' && token.info.startsWith('figure') && token.level === 0) {
      flush();
      const block = figure(token, checkGroups, problem);
      if (block) result.at(-1)?.blocks.push(block);
    } else run.push(token);
  }
  flush();
  if (result.length === 0) problem('a lesson must start with a heading of level 2');
  return result;
}

function figure(token, checkGroups, problem) {
  const name = token.info.trim().slice('figure:'.length);
  if (name !== 'groups') {
    problem(`unknown figure "${name}"`);
    return null;
  }
  const groups = parse(token.content);
  if (!checkGroups(groups)) return null;
  if (groups.both > Math.min(groups.first.size, groups.second.size)) problem('the overlap of a groups figure is larger than a group');
  return { kind: 'groups', groups };
}
