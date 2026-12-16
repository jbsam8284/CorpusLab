# CorpusLab

Read thousands of words at once and see what a writer really does. CorpusLab counts words and phrases, shows every use of a word in context (a concordance), finds the words that keep each other company (collocations), compares two sets of texts to find their keywords, measures sentence length, vocabulary and reading level, and shows which texts are alike in style and content. It works for literature, student essays, speeches, job adverts, customer reviews or any other texts. Every result comes with a plain-language conclusion and charts, on screen and in the report. It runs entirely in the browser: no server, no database, no sign-in. Texts are kept on the device (browser storage) and can be saved to and opened from a file.

## What it does

- Texts: paste texts or open plain text files (.txt, several at once), in one or two groups (for example Austen and Dickens, or good and bad reviews). A file can be one text, split at lines that begin with ###, or split into one text per paragraph (for reviews, answers or posts). Texts can be renamed, edited, moved between groups and removed.
- Style: words, sentences, words a sentence, letters a word, share of long words, standardised type–token ratio (different words in each 100), content words, hapax legomena, Yule's K, and six reading-level formulas (Flesch reading ease, Flesch–Kincaid grade, Gunning fog, SMOG, Coleman–Liau, automated readability index), for each text and each group, with a chart of sentence lengths and the reading ease of each text.
- Words: frequency lists of words, two-word or three-word phrases, with or without common little words, per 1,000 words and in how many texts; and a count of your own list of words or phrases (skills in job adverts, features in reviews, themes in essays), with * for any ending.
- Concordance: every use of a word or phrase with the words around it, sorted by the words before or after, filtered to lines with another word nearby, with a plot of where it comes in each text and the commonest words just before and after.
- Collocates: the words near a chosen word, ranked by logDice, MI, t-score or log-likelihood, with how often they come together, how often they would by chance and which side they usually stand on. Tap a word to read those lines.
- Keywords: words used significantly more in one group than the other, or in one text than the rest, by log-likelihood with log ratio, at a chosen level of significance, with names marked.
- Similarity: Burrows' Delta for closeness in style, cosine similarity for shared content, and coverage of a model text's key terms (for marking answers against a model answer).
- Real-life examples: Austen and Dickens; student essays against a model answer; US inaugural addresses, early and modern; job adverts in Kerala and Bengaluru; good and bad reviews of a mixer grinder; and a blank study.
- Every result also comes in plain words, on screen and in the report.
- Report as a single web page to download, or print and save as PDF. Tables as CSV files for spreadsheets. Studies, with their texts, saved and opened as JSON files.
- Installs as an app on phones and computers and works offline, the example texts included. Light and dark themes.

## Files

- `index.html` the page
- `js/corpus.js` all the counting and statistics: words, sentences, syllables, readability, frequency lists, concordance, collocations, keywords, Delta and similarity (no page code; can be tested on its own with Node)
- `js/charts.js` the charts (plain SVG, no chart library)
- `js/templates.js` the ready-made examples and default settings
- `js/app.js` screens, saving, reports
- `css/app.css`, `css/report.css` styles
- `texts/` the example texts
- `sw.js` offline support; `manifest.webmanifest` and `icons/` for installing


## Where the example texts come from

- Novels: Pride and Prejudice (chapters 1–9) and Persuasion (chapters 1–5) by Jane Austen; Great Expectations (chapters 1–4) and Oliver Twist (chapters 1–4) by Charles Dickens. Public domain. Text from Project Gutenberg (eBooks 1342, 105, 1400 and 730) by way of the GITenberg copies, with the Project Gutenberg header, licence and footer removed. Only the opening chapters are included, to keep the app small on a phone.
- Speeches: the inaugural addresses of George Washington (1789), Thomas Jefferson (1801), Abraham Lincoln (1861 and 1865), Franklin D. Roosevelt (1933), John F. Kennedy (1961), Ronald Reagan (1981) and Barack Obama (2009). Works of the United States government and in the public domain. Text from the C-SPAN inaugural address corpus as distributed with the Natural Language Toolkit (NLTK).
- Student essays and model answer ("Online learning: advantages and disadvantages"), job adverts and customer reviews: written for CorpusLab as invented samples. The people, companies and products in them are not real.

## Methods

- Words: runs of letters, with apostrophes and hyphens inside a word kept and short abbreviations such as B.Tech kept whole. Numbers are left out unless chosen. Phrases (two and three words) do not cross a sentence end or punctuation.
- Sentences end at . ? or ! followed by a space, or at a blank line; common abbreviations and initials do not end a sentence.
- Syllables by a common rule of thumb for English spelling: count groups of vowels after dropping a silent final -e, -es or -ed; words of three letters or fewer count as one.
- Readability: Flesch (1948), Kincaid and others (1975), Gunning (1952), McLaughlin (1969), Coleman and Liau (1975), Senter and Smith (1967).
- Standardised type–token ratio: mean over consecutive blocks of 100 words. Yule's K (1944).
- Collocations: observed against expected co-occurrence in the window; MI and t-score (Church and Hanks 1990; Church and others 1991), logDice (Rychlý 2008), log-likelihood (Dunning 1993).
- Keywords: log-likelihood G² as in Rayson and Garside (2000), with critical values 3.84, 6.63, 10.83 and 15.13 for p < 0.05, 0.01, 0.001 and 0.0001; log ratio (Hardie 2014).
- Style similarity: Burrows' Delta (Burrows 2002) over the most frequent words. Content similarity: cosine of content-word counts.

CorpusLab counts words; it does not understand them. Read the lines behind any number before drawing a conclusion.
