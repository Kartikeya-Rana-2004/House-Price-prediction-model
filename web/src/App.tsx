import { Accuracy, Range, Somewhere } from "./Checks";
import { Dusk } from "./Dusk";
import { Header } from "./Header";
import { Income, Limits, Method } from "./Homes";
import { Place } from "./Place";
import { PORTFOLIO, REPO } from "./ui/kit";
import "./theme-night.css";
import "./page.css";

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Dusk />
        <Place />
        <div className="day"><Accuracy /><Somewhere /><Range /><Income /><Limits /><Method /></div>
      </main>
      <footer className="end night">
        <div className="wrap">
          <p className="m-0 text-[1.125rem]">Built by Kartikeya Rana, Applied Data Science, Penn State.</p>
          <nav aria-label="Links" className="mt-6"><a className="link" href={PORTFOLIO}>All my projects</a><a className="link" href={REPO}>Code on GitHub</a><a className="link" href="https://linkedin.com/in/kartikeyarana2004">LinkedIn</a><a className="link" href="mailto:kartikeyarana2004@gmail.com">Email</a></nav>
        </div>
      </footer>
    </>
  );
}
