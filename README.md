# Bijit’s Blog

Personal writing on AI engineering, software, and infrastructure.

## Structure

- `/` and `/blog/`: chronological post index.
- `/about/`: author and project introduction.
- `/blog/posts/ont/`: Ont introduction and architecture.
- `/blog/posts/continuous-learning-loop-for-agent-memory/`: cross-post of the original Medium article; canonical points to Medium.
- `/assets/blog.css`: responsive shared layout.

## Publishing

GitHub Pages serves `main` from the repository root. The site uses plain HTML and CSS without a build step; `.nojekyll` preserves the static paths. Add each new article to the post index and sitemap, using its publication date.

## Local preview

Run `python -m http.server 8000` from the repository root and visit `http://localhost:8000`.
