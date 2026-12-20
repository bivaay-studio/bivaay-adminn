# Bivaay Studio admin

1. Copy `.env.example` to `.env.local` and fill it in.
2. `npm install`
3. `npm run dev` (or `npm run build` for production; the output goes to `dist/`).

Photos: categories are cropped to a circle, products to the shop frame (4:3).
To change the product frame shape, edit `PRODUCT_ASPECT` in `src/components/ImageCropper.tsx`.
