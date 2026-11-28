This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Google Maps

The Map tab centers on the clinic from the mock session. To use the [Google Maps Embed API](https://developers.google.com/maps/documentation/embed/get-api-key), enable it in Google Cloud and set `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY` in `frontend/.env.local` before starting the dev server or building. Restrict the browser-visible key to the Maps Embed API and your site's origins. Without a key, the tab uses a standard Google Maps embed.

## Clinic registration

Select **Register clinic** from the home header or open `/sign-up` to register a clinic using Supabase Auth. The project’s public API settings are the defaults. To use a different Supabase project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` together. If email confirmation is enabled, add your app’s `/sign-up/confirm` URL to the project’s Auth redirect allowlist.

The signup map lets users drop a pin to fill latitude and longitude. It uses OpenStreetMap when a Google Maps JavaScript API key is unavailable. To use Google Maps, enable the Maps JavaScript API, restrict the browser key to your app’s website origins, and set `NEXT_PUBLIC_GOOGLE_MAPS_JAVASCRIPT_API_KEY` in `frontend/.env.local` before starting or building the app.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
