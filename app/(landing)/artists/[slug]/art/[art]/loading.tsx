/**
 * Shown the moment a code is scanned, while the piece loads: the page's own shape (picture, title, price, Buy),
 * so a slow connection shows where the painting is about to appear instead of a blank screen.
 */
export default function Loading() {
  const bar = "rounded-md bg-ink/10 motion-safe:animate-pulse";
  return (
    <div role="status" aria-live="polite" className="mx-auto grid max-w-[1240px] md:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] md:gap-10 md:px-6 md:pt-5 lg:gap-12">
      <span className="sr-only">Loading the piece</span>
      <div aria-hidden="true" className="aspect-[4/5] w-full bg-ink/10 motion-safe:animate-pulse md:rounded-[18px]" />
      <div aria-hidden="true" className="grid content-start gap-4 px-4 pt-3 sm:px-6 md:px-0 md:pt-1">
        <div className={`${bar} h-9 w-3/4`} />
        <div className={`${bar} h-7 w-24`} />
        <div className="mt-2 grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-[76px]`} />)}
        </div>
        <div className={`${bar} mt-2 h-12 w-full rounded-full`} />
      </div>
    </div>
  );
}
