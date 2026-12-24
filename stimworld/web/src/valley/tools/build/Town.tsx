/* Town (tool)
   For: what you've built in Build: a home or its pegs on each zoned plot, and everything you've placed.
   Remember: the roads aren't here. They're part of the street network, which draw redraws. */
import { useValley } from "../../world/changes";
import { height } from "../../world/hills";
import { hash } from "../../world/random";
import { Piece } from "../../atoms/Piece";
import { Home } from "../../organisms/Home";
import { SITE_KINDS } from "../../organisms/homes/kinds";
import { city, CITY, homesGrown, pegs } from "./city";
import { Prop } from "./Prop";

export function Town() {
  useValley();
  const { zones, props } = city(), { grown } = homesGrown();
  return (
    <primitive object={CITY}>
      {zones.flatMap((zone) => zone.plots.map((plot, n) => {
        const place = { position: [plot.x, height(plot.x, plot.z), plot.z] as [number, number, number], turn: plot.a, data: { cityKey: `plot:${zone.id}:${n}` } };
        const kind = SITE_KINDS[Math.floor(hash(zone.id * 13 + n, 5) * SITE_KINDS.length)];
        return grown.has(`${zone.id}:${n}`) ? <Home key={`home ${zone.id} ${n}`} kind={kind} seed={zone.id * 31 + n} {...place} /> : <Piece key={`pegs ${zone.id} ${n}`} make={pegs} {...place} />;
      }))}
      {props.map((p) => <Prop key={`${p.kind} ${p.id}`} kind={p.kind} position={[p.x, height(p.x, p.z), p.z]} turn={p.a} data={{ cityKey: `prop:${p.id}` }} />)}
    </primitive>
  );
}
