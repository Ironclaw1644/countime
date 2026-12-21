/**
 * The name picker, its admin page and its takedown form stay off the public
 * site until PICKER_LIVE=1 is set for Production in Vercel. Previews and local
 * builds have them on. The value is fixed at build time in next.config.ts.
 */
export const PICKER_LIVE = process.env.NEXT_PUBLIC_PICKER_LIVE === '1';
