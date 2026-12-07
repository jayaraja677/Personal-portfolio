<<<<<<< HEAD
# Jayaraj A. —  Portfolio & Supabase Admin Dashboard

Built with pure **HTML5**, **CSS3**, and **Vanilla JavaScript** connected to **Supabase** (Database, Auth, and Storage).

## Structure

- `index.html` — Semantic HTML5 layout covering Home, About, Skills, Projects, Certificates, Education, Resume, Contact, Modals, and Admin Dashboard.
- `css/styles.css` — Dark obsidian/charcoal/crimson design system, 3D tilt cards, custom cursor, preloader, scroll-reveal states, responsive breakpoints, print styles, and `prefers-reduced-motion` support.
- `css/admin.css` — Admin authentication modal and CMS workspace styling.
- `js/supabase.js` — Initializes `window.supabaseClient` with Supabase JS v2.
- `js/data.js` — `PortfolioStore` reading and writing directly to Supabase tables (`profiles`, `skill_categories`, `skills`, `projects`, `certificates`, `education`, `resume`, `messages`, `site_settings`) and Storage buckets (`profile-images`, `project-images`, `certificates`, `resumes`).
- `js/effects.js` — Pure-JS HTML5 `<canvas>` 3D wireframe polyhedron & particle scene, 3D perspective tilt, magnetic buttons, custom cursor, parallax, and active navigation underline.
- `js/render.js` — Live DOM renderer, category filters, project case-study modal, and printable/uploaded resume viewer.
- `js/admin.js` — Supabase Auth + `admin_users` verified Admin Dashboard for Hero, About, Skills, Projects, Certificates, Education, Resume, Messages, and Password Security.
- `js/main.js` — Application bootstrap, async Supabase loading, and Contact form submission.

## Admin Access

- Click the discreet **Admin** button in the top navigation bar (or **System Access** in the footer, or press `Ctrl + Shift + A`).
- Sign in using your configured **Supabase Auth** admin email and password (authorized via `admin_users` and `is_admin()`).
=======
# Personal-portfolio
Personal portfolio website built with HTML, CSS, JavaScript, and Supabase to showcase my skills, education, certifications, and projects.
>>>>>>> 0bccee3b3a0e033344c4de5135acef718a69777d
