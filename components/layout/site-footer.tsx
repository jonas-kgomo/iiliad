import Link from "next/link";
import { Logo } from "./site-nav";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Your personal AI travel concierge for South Africa. Tell Travello where you'd like to go and it handles flights, stays and cars.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <span className="font-medium">Plan</span>
            <Link href="/trips/new" className="text-muted-foreground hover:text-foreground">New trip</Link>
            <Link href="/group/new" className="text-muted-foreground hover:text-foreground">Group trip</Link>
            <Link href="/explore" className="text-muted-foreground hover:text-foreground">Explore</Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-medium">You</span>
            <Link href="/trips" className="text-muted-foreground hover:text-foreground">My Trips</Link>
            <Link href="/saved" className="text-muted-foreground hover:text-foreground">Saved</Link>
            <Link href="/profile" className="text-muted-foreground hover:text-foreground">Profile</Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-medium">About</span>
            <span className="text-muted-foreground">Prices in ZAR</span>
            <span className="text-muted-foreground">Times in SAST</span>
            <Link href="/profile#photo-credits" className="text-muted-foreground hover:text-foreground">Photo credits</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Travello · Photography via Wikimedia Commons</div>
    </footer>
  );
}
