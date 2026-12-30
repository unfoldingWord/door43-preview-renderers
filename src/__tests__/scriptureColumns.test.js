import {
  parseScriptureExtras,
  renderScriptureColumns,
  getBibleColumns,
  dropBraces,
  suppliedWordsHtml,
  quoteForDisplay,
} from '../renderers/scriptureColumns.js';
import { renderTranslationNotesHtml } from '../renderers/translationNotesRenderer.js';
import { renderTsvQuestionsHtml } from '../renderers/tsvQuestionsRenderer.js';
import { renderTranslationWordsLinksHtml } from '../renderers/translationWordsLinksRenderer.js';

/**
 * ULT/UST wrap supplied words in {curly braces}. The Aligned Bible renderer
 * hides the braces and greys the words unless `editorMode`; the parallel scripture
 * columns of the TSV renderers do the same (issue #43), while the TWL quote
 * trimming, which reads verse text through bibleHelpers directly, is unaffected.
 */
const grey = (words) => `<span style="color:#999">${words}</span>`;

const extras = {
  ult: {
    type: 'usfm',
    subject: 'Aligned Bible',
    books: { tit: '\\id TIT\n\\c 1\n\\v 1 Paul, a servant {of God}\n\\v 2 {the} hope of life\n' },
  },
  ust: {
    type: 'usfm',
    subject: 'Aligned Bible',
    books: {
      tit: '\\id TIT\n\\c 1\n\\v 1 I, Paul, {write this letter to you, Titus. I} serve God\n',
    },
  },
  ugnt: {
    type: 'usfm',
    subject: 'Greek New Testament',
    books: { tit: '\\id TIT\n\\c 1\n\\v 1 Παῦλος δοῦλος {Θεοῦ}\n' },
  },
};

describe('parseScriptureExtras and the supplied-word braces', () => {
  test('the parsed text keeps the braces for the columns to show or grey', () => {
    const parsed = parseScriptureExtras(extras);
    expect(parsed.ult.chapters.tit['1']['1']).toBe('Paul, a servant {of God}');
    expect(parsed.ust.chapters.tit['1']['1']).toBe(
      'I, Paul, {write this letter to you, Titus. I} serve God'
    );
    // Greek originals are never scripture columns.
    expect(parsed.ugnt).toBeUndefined();
  });

  test('the columns grey the supplied words, or keep the braces under editorMode', () => {
    const bibles = getBibleColumns(extras);
    const parsed = parseScriptureExtras(extras);
    const plain = renderScriptureColumns(bibles, parsed, 'tit', '1', '1');
    expect(plain).toContain(`>Paul, a servant ${grey('of God')}<`);
    expect(plain).not.toMatch(/[{}]/);
    const editing = renderScriptureColumns(
      bibles,
      parsed,
      'tit',
      '1',
      '1',
      {},
      { editorMode: true }
    );
    expect(editing).toContain('>Paul, a servant {of God}<');
    expect(editing).not.toContain('color:#999');
  });
});

describe('suppliedWordsHtml', () => {
  test.each([
    [
      'several words and punctuation',
      'I, {write to you, Titus. I} serve',
      `I, ${grey('write to you, Titus. I')} serve`,
    ],
    ['part of a word', 'the flock{s} are', `the flock${grey('s')} are`],
    ['neighbours share a span', 'a land {that} {does} not', `a land ${grey('that does')} not`],
    ['a brace opened in another verse', 'the end} of it', 'the end of it'],
    ['a brace closed in another verse', 'the {start of it', 'the start of it'],
    ['three neighbours share a span', 'x {a} {b} {c} y', `x ${grey('a b c')} y`],
    ['a pair next to an open brace', 'of {God} {who is', `of ${grey('God')} who is`],
    ['a closing brace next to a pair', 'end} {who is}', `end ${grey('who is')}`],
    ['markup characters are escaped', 'a {<b> & c}', `a ${grey('&lt;b&gt; &amp; c')}`],
    ['no braces', 'a servant of God', 'a servant of God'],
  ])('%s', (label, text, html) => {
    expect(suppliedWordsHtml(text)).toBe(html);
  });
});

describe('dropBraces', () => {
  test('drops paired and lone braces, and takes a missing text as empty', () => {
    expect(dropBraces('**{were}** and a} b')).toBe('**were** and a b');
    expect(dropBraces(undefined)).toBe('');
  });

  test('quoteForDisplay drops them from a GL quote, in every span', () => {
    expect(quoteForDisplay('things} that {are} & {not')).toBe('things that are … not');
  });
});

function tsvData(subject, rows) {
  return {
    type: 'tsv',
    subject,
    title: subject,
    books: {
      tit: {
        title: 'Titus',
        identifier: 'tit',
        sort: 57,
        chapters: { 1: { verses: { 1: rows } } },
      },
    },
    extras,
  };
}

describe('the TSV renderers thread editorMode into their scripture columns', () => {
  const noteRow = [
    { ID: 'n1', Reference: '1:1', Quote: 'Παῦλος', Occurrence: '1', Note: 'A note.' },
  ];
  const questionRow = [{ ID: 'q1', Reference: '1:1', Question: 'Who?', Response: 'Paul.' }];
  const twlRow = [
    {
      ID: 'w1',
      Reference: '1:1',
      Quote: 'Παῦλος',
      Occurrence: '1',
      TWLink: 'rc://*/tw/dict/bible/names/paul',
    },
  ];

  test.each([
    [
      'Translation Notes',
      () => renderTranslationNotesHtml(tsvData('TSV Translation Notes', noteRow)),
      (o) => renderTranslationNotesHtml(tsvData('TSV Translation Notes', noteRow), o),
    ],
    [
      'Translation Questions',
      () => renderTsvQuestionsHtml(tsvData('TSV Translation Questions', questionRow)),
      (o) => renderTsvQuestionsHtml(tsvData('TSV Translation Questions', questionRow), o),
    ],
    [
      'Translation Words Links',
      () => renderTranslationWordsLinksHtml(tsvData('TSV Translation Words Links', twlRow)),
      (o) => renderTranslationWordsLinksHtml(tsvData('TSV Translation Words Links', twlRow), o),
    ],
  ])('%s: grey words by default, braces under editorMode', (label, renderDefault, renderWith) => {
    const plain = renderDefault().sections.body;
    expect(plain).toContain(`Paul, a servant ${grey('of God')}`);
    expect(plain).toContain(`I, Paul, ${grey('write this letter to you, Titus. I')} serve God`);
    expect(plain).not.toMatch(/[{}]/);

    const editing = renderWith({ editorMode: true }).sections.body;
    expect(editing).toContain('Paul, a servant {of God}');
    expect(editing).toContain('{write this letter to you, Titus. I}');
    expect(editing).not.toContain('color:#999');
  });
});

describe('braces in GL quotes and notes', () => {
  const glQuotes = { en_ult: { Quote: 'a servant {of God}' }, en_ust: { Quote: 'I} serve' } };
  const rows = (extra) => [
    { ID: 'r1', Reference: '1:1', Quote: 'δοῦλος', Occurrence: '1', GLQuotes: glQuotes, ...extra },
  ];
  const note = { Note: 'You could say **{of God}**. See `{x}`.' };
  const question = { Question: 'Who?', Response: 'Paul.' };
  const link = { TWLink: 'rc://*/tw/dict/bible/kt/servant' };
  const notesData = () => ({
    ...tsvData('TSV Translation Notes', rows(note)),
    extras: { ...extras, twl: tsvData('TSV Translation Words Links', rows(link)) },
  });

  test.each([
    ['Translation Notes, with the words table', () => renderTranslationNotesHtml(notesData())],
    [
      'Study Questions',
      () => renderTsvQuestionsHtml(tsvData('TSV Study Questions', rows(question))),
    ],
    [
      'Translation Words Links',
      () => renderTranslationWordsLinksHtml(tsvData('TSV Translation Words Links', rows(link))),
    ],
    [
      'Translation Words Links glossary',
      () =>
        renderTranslationWordsLinksHtml(tsvData('TSV Translation Words Links', rows(link)), {
          layout: 'glossary',
        }),
    ],
  ])('%s', (label, render) => {
    const { body } = render().sections;
    expect(body).toContain('<bdi dir="ltr">a servant of God</bdi>');
    expect(body).not.toMatch(/[{}]/);
    // The data keeps what the quote lookup returned.
    expect(glQuotes.en_ult.Quote).toBe('a servant {of God}');
  });

  test('the note keeps its markup and is not grey; editorMode does not bring the braces back', () => {
    const { body } = renderTranslationNotesHtml(notesData(), { editorMode: true }).sections;
    expect(body).toContain('You could say <strong>of God</strong>. See <code>x</code>.');
    expect(body).toContain('<bdi dir="ltr">I serve</bdi>');
  });
});
