/* Valley (tool)
   For: everything in the valley, in the order it's built.
   Remember: the order matters. Later steps look at what earlier ones placed, and share one run of random numbers. */
import { useState } from "react";
import type { Model } from "../world/types";
import { scene } from "../world/renderer";
import { buildGround } from "../land/ground";
import { buildRiver } from "../land/river";
import { buildBackdrop } from "../land/backdrop";
import { buildSky } from "../land/sky";
import { buildAir } from "../land/air";
import { addLights, lightNow } from "../land/light";
import { clearFarms } from "../land/oldTown";
import { buildSpring } from "../organisms/spring";
import { buildBridges } from "../organisms/bridges";
import { chooseSites } from "../organisms/sites";
import { buildHauler } from "../organisms/hauler";
import { buildStores } from "../organisms/stores";
import { buildPower } from "../organisms/battery";
import { buildClinic } from "../organisms/clinic";
import { buildGazebo } from "../organisms/gazebo";
import { loadFurniture } from "../organisms/house/furniture";
import { buildHome } from "../organisms/house/home";
import { placeTown } from "../land/plots";
import { readyStructs } from "../organisms/ruins/rebuild";
import { startYard, fillYard, finishYard } from "../organisms/yard";
import { buildStation } from "../organisms/station";
import { addDecor, addWoods } from "../land/merged";
import { buildFolk } from "../organisms/folk/folk";
import { buildDee } from "../organisms/dee";
import { startInput } from "./input";
import { startLook } from "./setLook";
import { findSpinners } from "./frame";
import { addPlinth } from "./edit/state";
import { loadNotes } from "./edit/notes";
import { openFromAddress } from "./edit/openClose";
import { countHomes, loadLayout } from "./edit/layout";
import { syncTools } from "./edit/tools";
import { countCity } from "./build/city";
import { addRing } from "./build/marks";
import { startBuild } from "./build/build";
import { Town } from "./build/Town";

/** One step of building: it puts its models in the scene when it runs, and React looks after them from then on. */
function Part({ build }: { build: () => void }) {
  const [models] = useState(() => {
    const before = new Set<Model>(scene.children); build();
    return scene.children.filter((o) => !before.has(o));
  });
  return models.map((model) => <primitive key={model.uuid} object={model} />);
}

export function Valley() {
  return (
    <>
      <Part build={buildGround} />
      <Part build={buildRiver} />
      <Part build={buildBackdrop} />
      <Part build={buildSky} />
      <Part build={buildAir} />
      <Part build={addLights} />
      <Part build={lightNow} />
      <Part build={clearFarms} />
      <Part build={buildSpring} />
      <Part build={buildBridges} />
      <Part build={chooseSites} />
      <Part build={buildHauler} />
      <Part build={buildStores} />
      <Part build={buildPower} />
      <Part build={buildClinic} />
      <Part build={buildGazebo} />
      <Part build={loadFurniture} />
      <Part build={buildHome} />
      <Part build={placeTown} />
      <Part build={readyStructs} />
      <Part build={startYard} />
      <Part build={fillYard} />
      <Part build={buildStation} />
      <Part build={addDecor} />
      <Part build={buildFolk} />
      <Part build={buildDee} />
      <Part build={addWoods} />
      <Part build={startInput} />
      <Part build={startLook} />
      <Part build={findSpinners} />
      <Part build={addPlinth} />
      <Part build={finishYard} />
      <Part build={loadNotes} />
      <Part build={countHomes} />
      <Part build={loadLayout} />
      <Part build={syncTools} />
      <Town />
      <Part build={countCity} />
      <Part build={addRing} />
      <Part build={startBuild} />
      <Part build={openFromAddress} />
    </>
  );
}
