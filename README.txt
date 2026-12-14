HINDUSTAN AZHARI FOUNDATION WEBSITE

FILES (keep this structure)
  index.html, style.css, script.js     -> home page
  common.js, site-data.js              -> shared navbar/footer, helpers, lists (programme names etc.)
  page.js + story.html, team.html, work.html, events.html, gallery.html, partners.html, legal.html -> inner pages
  admin/ (index.html, admin.js, admin.css) -> admin panel, open yoursite.com/admin (password only)
  firebase-config.js                   -> paste your Firebase config here
  firestore.rules                      -> paste into Firebase Firestore Rules and Publish
  logo.jpg, kidzee.jpg, story.jpg                 -> YOUR images (same folder as index.html)

NAVBAR PAGES
  About HAF: index.html#about | story.html | #vision | #values
  Administration: team.html?t=management | education | advisors | finance | food | healthcare | technology
  Our Work: work.html?w=<slug>        Events: events.html?s=upcoming | ongoing | completed
  Gallery: gallery.html?c=<slug>      Partners: partners.html      Legal: legal.html
  To rename a programme / team / work page, edit site-data.js.

FIREBASE SETUP
  1. Firebase Console -> Add project.
  2. (No Authentication needed - admin page asks only a password.)
  3. Build -> Firestore Database -> Create database (production mode).
     Rules tab -> paste firestore.rules -> Publish (do this again after every update).
  4. Project settings -> Your apps -> Web (</>) -> copy config into firebase-config.js.

NOTE: the site must be opened through a web server / hosting (not by double-clicking
the file), because it uses JavaScript modules. Locally use VS Code "Live Server".
