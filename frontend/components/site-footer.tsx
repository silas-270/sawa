/** Footer with the required attributions (WHO eEML data, clinic photos). */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-card">
      <div className="mx-auto grid max-w-5xl gap-1 px-5 py-6 text-xs text-muted-foreground sm:px-8">
        <p>
          Medicine data: WHO Electronic Essential Medicines List (eEML), World Health Organization –{" "}
          <a className="underline underline-offset-2" href="https://list.essentialmeds.org" target="_blank" rel="noreferrer">list.essentialmeds.org</a>{" "}
          (CC BY 3.0 IGO).
        </p>
        <p>
          Clinic photos via Wikimedia Commons: Peter Norrthon, Javiag26, Dorivaldo de C. M. dos Santos (CC BY-SA); USAID Africa Bureau (public domain).
        </p>
      </div>
    </footer>
  );
}
