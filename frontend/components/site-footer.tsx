export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-background">
      <div className="mx-auto max-w-5xl px-5 py-6 text-xs text-muted-foreground sm:px-8">
        Medicine data: WHO Electronic Essential Medicines List (eEML), World Health Organization –{" "}
        <a className="underline underline-offset-2" href="https://list.essentialmeds.org" target="_blank" rel="noreferrer">
          list.essentialmeds.org
        </a>{" "}
        (CC BY 3.0 IGO). Sawa is not affiliated with or endorsed by WHO.
      </div>
    </footer>
  );
}
