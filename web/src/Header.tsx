import { useEffect, useRef, useState } from "react";
import { MenuIcon } from "@/components/kobra/menu-icon";
import { file, PORTFOLIO, REPO } from "./ui/kit";

const MAIN = [["California at dusk", "top"], ["Price a place", "place"], ["How close it gets", "accuracy"], ["Somewhere new", "new"], ["Income and location", "income"], ["Limits", "limits"]];
const MORE = [["All my projects", PORTFOLIO], ["Analysis notebook", file("california_housing_analysis.ipynb")], ["Code on GitHub", REPO], ["LinkedIn", "https://linkedin.com/in/kartikeyarana2004"], ["Email", "mailto:kartikeyarana2004@gmail.com"]];

/** A white side sheet over a blurred page. The link under the pointer stays dark while the rest fade. */
export function Header() {
  const box = useRef<HTMLDialogElement>(null), to = useRef(""), [open, setOpen] = useState(false);
  const show = () => { to.current = ""; box.current!.showModal(); setOpen(true); };
  const closed = () => {
    setOpen(false);
    const el = to.current && document.getElementById(to.current);
    if (!el) return;
    el.scrollIntoView();
    el.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true });
  };
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const f = () => { if (Math.abs(scrollY - last) < 8) return; setAway(scrollY > last && scrollY > innerHeight * 0.5); last = scrollY; };
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);
  let i = 0;
  const step = () => ({ "--i": i++ }) as React.CSSProperties;
  return (
    <>
      <a className="skip" href="#place">Skip to the price estimate</a>
      <button type="button" className="menu-btn" data-away={away || undefined} aria-haspopup="dialog" aria-expanded={open} onClick={show}><MenuIcon open={open} size={20} strokeWidth={1.8} />Menu</button>
      <dialog ref={box} className="side" aria-label="Menu" onClose={closed} onClick={(e) => e.target === e.currentTarget && box.current!.close()}>
        <div className="side-in">
          <button type="button" className="side-x" onClick={() => box.current!.close()}><MenuIcon open size={20} strokeWidth={1.8} />Close</button>
          <nav aria-label="Menu">
            <ul className="side-main">{MAIN.map(([name, id]) => <li key={id} style={step()}><a href={`#${id}`} onClick={(e) => { e.preventDefault(); to.current = id; box.current!.close(); }}>{name}</a></li>)}</ul>
            <ul className="side-more">{MORE.map(([name, href]) => <li key={name} style={step()}><a href={href}>{name}</a></li>)}</ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
