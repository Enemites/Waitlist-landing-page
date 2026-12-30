import type { ReactNode } from "react";
import { scrollToWaitlist } from "../../lib/scroll";
import CompetitiveFilm from "./CompetitiveFilm";

export default function CompetitivePath({ children }: { children?: ReactNode }) {
  return (
    <div className="competitive-path">
      <section className="product-container competitive-intro" aria-labelledby="competitive-heading">
        <div className="competitive-intro-copy">
          <h2 id="competitive-heading">Would you split <em>your team?</em></h2>
          <p>
            You need to cross the river. Three opponents guard the bridge, but a
            teammate spots stepping stones downstream. Sending two players that
            way would leave the other two outnumbered at the bridge.
          </p>
        </div>
        <img
          className="competitive-world-illustration"
          src="/assets/realms/competitive-crossing-1536.webp"
          srcSet="/assets/realms/competitive-crossing-768.webp 768w, /assets/realms/competitive-crossing-1536.webp 1536w"
          sizes="(max-width: 900px) 92vw, (max-width: 1440px) 53vw, 760px"
          width="1536"
          height="1024"
          alt="Four brass pieces face three ivory pieces across a stone bridge. A second path leads down to stepping stones in the river."
          loading="lazy"
          decoding="async"
        />
      </section>

      <section id="competitive-matchmaking" className="product-container competitive-matchmaking" aria-labelledby="competitive-matchmaking-heading">
        <div className="competitive-match-copy">
          <h2 id="competitive-matchmaking-heading">How a match works</h2>
          <p>
            You’ll be able to join with friends or find a team in Realms. Both
            teams get the same objective and decide how to divide the work.
          </p>
          <p>
            The other team can see the river too. If they send someone to watch
            the stones, the bridge suddenly looks like a better bet.
          </p>
        </div>
        <CompetitiveFilm />
      </section>

      {children}

      <div className="product-container competitive-invitation">
        <p>Want to know when team matches open?</p>
        <a href="#join-waitlist" className="competitive-waitlist-link" onClick={scrollToWaitlist}>Get match updates</a>
      </div>
    </div>
  );
}
