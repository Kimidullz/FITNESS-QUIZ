# Gen Z quizzes

One short quiz per Gen Z coaching topic. Plain HTML, no build step.

- `genz/5/` is the link for the group. It opens only the Topik 5 quiz and has its own WhatsApp preview.
- `genz/` lists every quiz, for the coaches.
- Topik 1 has no quiz. The old link `genz/1/` opens the Topik 2 quiz (the two topics swapped on 31 Dec 2026).
- Questions are in the `T` list in `genz/index.html`. Pictures are in `genz/img/` (`s_N.jpg` = WhatsApp preview).
- Members write their name first. Name, quiz, score and the questions they got wrong go to a Google Form (`FORM` in `genz/index.html`) that fills Kimi's private Google Sheet. The form only receives: nobody can read the answers from the page. With no internet the score waits on the phone and is sent next time.
- The pages are `noindex`, so Google does not list them.
