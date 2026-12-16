/* CorpusLab ready-made examples. Novels and speeches are public-domain texts; essays, job adverts and reviews are invented samples written for CorpusLab. */
(function (root) {
  'use strict';

  var TEMPLATES = [
    {
      id: 'novels', mark: 'Aa', title: 'Austen and Dickens compared',
      blurb: 'Two novels by each author: which words, sentences and habits set their styles apart.',
      guide: 'Opening chapters of Pride and Prejudice and Persuasion (Jane Austen) against Great Expectations and Oliver Twist (Charles Dickens), from Project Gutenberg. Look at Keywords for the words each author favours, Similarity to see whether the texts group by author, and Concordance for how often each uses “said”.',
      A: { name: 'Jane Austen', files: [
        { file: 'texts/austen-pride-and-prejudice.txt', name: 'Pride and Prejudice (1813), chapters 1–9' },
        { file: 'texts/austen-persuasion.txt', name: 'Persuasion (1817), chapters 1–5' }] },
      B: { name: 'Charles Dickens', files: [
        { file: 'texts/dickens-great-expectations.txt', name: 'Great Expectations (1861), chapters 1–4' },
        { file: 'texts/dickens-oliver-twist.txt', name: 'Oliver Twist (1838), chapters 1–4' }] },
      words: { corpus: 'AB', n: 1, stop: true },
      kwic: { q: 'said', corpus: 'AB', sort: 'R1' },
      col: { q: 'very', corpus: 'A', stop: true, minO: 3 },
      keys: { mode: 'AB', minFreq: 5, p: 0.01, names: true },
      sim: { model: '' }
    },
    {
      id: 'essays', mark: '✎', title: 'Student essays against a model answer',
      blurb: 'Six answers to one exam question: how much of the model answer each covers, and how each is written.',
      guide: 'Six student answers (invented samples) to the question “Discuss the advantages and disadvantages of online learning for college students”, with the teacher’s model answer. Similarity shows how many of the model answer’s key terms each essay uses; Style compares sentence length, vocabulary and reading level.',
      A: { name: 'Student essays', files: [{ file: 'texts/essays-online-learning.txt', split: 'heading', skip: ['Model answer'] }] },
      B: { name: 'Model answer', files: [{ file: 'texts/essays-online-learning.txt', split: 'heading', only: ['Model answer'] }] },
      words: { corpus: 'A', n: 1, stop: true },
      kwic: { q: 'very', corpus: 'AB', sort: 'R1' },
      col: { q: 'students', corpus: 'AB', stop: true, minO: 2 },
      keys: { mode: 'AB', minFreq: 3, p: 0.05, names: true },
      sim: { model: 'B:Model answer' }
    },
    {
      id: 'speeches', mark: '❝', title: 'Inaugural addresses, then and now',
      blurb: 'American presidents’ inaugural speeches from 1789–1865 against 1933–2009: how public language changed.',
      guide: 'Four early inaugural addresses (Washington 1789, Jefferson 1801, Lincoln 1861 and 1865) against four modern ones (Franklin Roosevelt 1933, Kennedy 1961, Reagan 1981, Obama 2009). These are US government works and in the public domain. Look at Style for sentence length and reading level, and Keywords for the shift from “the Constitution” and “the Union” to “we” and “America”.',
      A: { name: 'Modern addresses (1933–2009)', files: [
        { file: 'texts/inaugural-1933-roosevelt.txt', name: 'Franklin D. Roosevelt, 1933' },
        { file: 'texts/inaugural-1961-kennedy.txt', name: 'John F. Kennedy, 1961' },
        { file: 'texts/inaugural-1981-reagan.txt', name: 'Ronald Reagan, 1981' },
        { file: 'texts/inaugural-2009-obama.txt', name: 'Barack Obama, 2009' }] },
      B: { name: 'Early addresses (1789–1865)', files: [
        { file: 'texts/inaugural-1789-washington.txt', name: 'George Washington, 1789' },
        { file: 'texts/inaugural-1801-jefferson.txt', name: 'Thomas Jefferson, 1801' },
        { file: 'texts/inaugural-1861-lincoln.txt', name: 'Abraham Lincoln, 1861' },
        { file: 'texts/inaugural-1865-lincoln.txt', name: 'Abraham Lincoln, 1865' }] },
      words: { corpus: 'AB', n: 1, stop: true },
      kwic: { q: 'we', corpus: 'AB', sort: 'R1' },
      col: { q: 'government', corpus: 'AB', stop: true, minO: 2 },
      keys: { mode: 'AB', minFreq: 5, p: 0.01, names: false },
      sim: { model: '' }
    },
    {
      id: 'jobs', mark: '◎', title: 'Skills employers ask for',
      blurb: 'Twelve job adverts: which skills and phrases come up most, and in how many adverts.',
      guide: 'Twelve job adverts from Kerala and Bengaluru (invented samples): data analyst, developers, teacher, accounts, marketing, support, laboratory, sales, HR, writing and office jobs. Words shows the commonest two-word phrases and how many adverts use each; the skills list below it counts the skills you type in.',
      A: { name: 'Job adverts', files: [{ file: 'texts/job-adverts.txt', split: 'heading' }] },
      B: { name: 'Corpus B', files: [] },
      words: { corpus: 'A', n: 2, stop: true, terms: 'communication skills\nteamwork\nproblem solving\nattention to detail\nexcel\nsql\npython\ntally\nmalayalam\nhindi\nleadership\ncreativity\nfreshers\nexperience' },
      kwic: { q: 'communication skills', corpus: 'A', sort: 'L1' },
      col: { q: 'skills', corpus: 'A', stop: true, minO: 2 },
      keys: { mode: 'text', minFreq: 2, p: 0.05, names: false },
      sim: { model: '' }
    },
    {
      id: 'reviews', mark: '★', title: 'Good and bad customer reviews',
      blurb: 'Sixty reviews of a mixer grinder: the words that mark praise and complaint, and what buyers say about the motor.',
      guide: 'Thirty good (4 and 5 star) and thirty bad (1 and 2 star) reviews of a mixer grinder (invented samples). Keywords shows the words that separate praise from complaint; Collocates shows what buyers say about the motor; Concordance lets you read every review that mentions it.',
      A: { name: 'Good reviews (4–5 stars)', files: [{ file: 'texts/reviews-good.txt', split: 'blank', prefix: 'Good review' }] },
      B: { name: 'Bad reviews (1–2 stars)', files: [{ file: 'texts/reviews-bad.txt', split: 'blank', prefix: 'Bad review' }] },
      words: { corpus: 'B', n: 1, stop: true },
      kwic: { q: 'motor', corpus: 'AB', sort: 'R1' },
      col: { q: 'motor', corpus: 'AB', stop: true, minO: 2 },
      keys: { mode: 'AB', minFreq: 3, p: 0.05, names: false },
      sim: { model: '' }
    },
    {
      id: 'custom', mark: '+', title: 'Blank study',
      blurb: 'Paste your own texts or open .txt files: one group, or two groups to compare.',
      guide: '',
      A: { name: 'Corpus A', files: [] }, B: { name: 'Corpus B', files: [] },
      words: {}, kwic: {}, col: {}, keys: {}, sim: {}
    }
  ];

  var DEFAULTS = {
    opt: { lower: true, numbers: false },
    words: { corpus: 'AB', n: 1, stop: true, minFreq: 1, filter: '', show: 50, terms: '' },
    kwic: { q: '', corpus: 'AB', width: 6, sort: 'text', withWord: '', span: 4 },
    col: { q: '', corpus: 'AB', L: 4, R: 4, minO: 3, stop: true, measure: 'dice' },
    keys: { mode: 'AB', text: '', minFreq: 5, p: 0.01, names: true },
    sim: { model: '', top: 100 }
  };

  var FILES = [];
  TEMPLATES.forEach(function (t) { ['A', 'B'].forEach(function (g) { t[g].files.forEach(function (f) { if (FILES.indexOf(f.file) < 0) FILES.push(f.file); }); }); });

  root.CLData = { TEMPLATES: TEMPLATES, DEFAULTS: DEFAULTS, FILES: FILES };
})(typeof window !== 'undefined' ? window : this);
