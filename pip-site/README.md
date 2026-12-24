# Pip the Robot: channel website

A plain HTML website for the Pip channel, with no build step. Everything the site serves is in `public/`:

- `index.html`, `style.css`, `app.js`: the page (twinkling pixel sky, plus a clickable Pip whose eyes follow your mouse)
- `media/`: Episode 1 video, its poster image, and the image used when the link is shared on social media
- `favicon.svg`: Pip's pixel head

Before going live, replace the YouTube and Instagram links near the bottom of `public/index.html`
with your real channel addresses.

## Preview it on your computer

```bash
cd pip-site/public
python -m http.server 8000
```

Then open http://localhost:8000

## Put it online with AWS Amplify (Gen 3)

You need an AWS account and the **AWS CLI v2** (Windows: `winget install -e --id Amazon.AWSCLI`).

```bash
aws login                                   # sign in to your AWS account
aws amplifygen3 app list                    # checks your sign-in works
cd pip-site
aws amplifygen3 deploy --prebuilt public    # creates the app "pip-the-robot" and deploys a preview
```

The deploy prints a `Visit:` link to your preview site. When you're happy with it, make it the main site:

```bash
aws amplifygen3 deploy --prebuilt public -e production
```

The app name in `amplify.jsonc` (`pip-the-robot`) becomes part of the web address, and it can't be renamed later.
Change it before the first deploy if you want a different name.

### Adding a new episode

1. Render it with `pip-moon/make_video.py`.
2. Copy the MP4 into `public/media/`.
3. Replace one of the "Coming soon" cards in `index.html` with a card for the new episode.
4. Run the deploy command again.
