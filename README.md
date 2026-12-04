<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# MegaManager

This contains everything you need to run your app locally.



## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## GitHub Pages

The GitHub Actions workflow builds the Vite app and deploys `dist` to
`https://clintoo-weisei.github.io/megapro/`. Set the repository's Pages source
to **GitHub Actions**. The Pages site hosts the frontend only; the Express API must be deployed
separately for API-backed features. Set the repository Actions variable
`VITE_API_BASE_URL` to the HTTPS origin of that API. Until it is configured,
Google sign-in and Firestore features still work, while API-backed features
show a clear unavailable-backend message instead of the GitHub Pages 404 HTML.
