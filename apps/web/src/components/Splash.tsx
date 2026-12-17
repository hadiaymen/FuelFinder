import { PetroLogoTile } from './PetroMark';

/**
 * Splash screen — minimal recolour of the existing splash to the Stitch
 * project tokens. CUSAT SOE pill, charcoal logo tile, "Petro" wordmark,
 * cyan-blue progress bar and the tagline "Fuel when you need it."
 * Shown briefly on app boot only (~1000ms, with the fade animations
 * from index.css). The project has no splash screen, so no new design
 * is invented here.
 */
export function Splash() {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-light-surface px-xl py-2xl"
      role="status"
      aria-label="PETRO is loading"
    >
      <header className="flex w-full justify-center pt-lg animate-fade-lift">
        <div className="inline-flex items-center gap-xs rounded-full bg-light-surface-container px-md py-xs">
          <span className="size-2 rounded-full bg-cyan-blue" />
          <span className="font-label text-label-md uppercase tracking-wider text-main-text">
            CUSAT SOE
          </span>
        </div>
      </header>

      <section className="my-auto flex flex-col items-center gap-xl animate-fade-lift">
        <PetroLogoTile size={96} />
        <div className="flex flex-col items-center gap-sm text-center">
          <h1 className="font-display text-display-lg-mobile font-extrabold tracking-tight text-main-text">
            Petro
          </h1>
          <p className="font-body text-body-md text-muted-text">
            Campus-restricted petrol delivery
          </p>
        </div>
      </section>

      <footer className="flex w-full flex-col items-center gap-lg pb-md animate-fade-lift">
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-light-surface-container">
          <div className="h-full w-1/2 rounded-full bg-cyan-blue" />
        </div>
        <p className="font-label text-label-lg text-main-text">
          Fuel when you need it.
        </p>
      </footer>
    </div>
  );
}
