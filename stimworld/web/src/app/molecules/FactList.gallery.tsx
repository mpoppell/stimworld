import type { Examples } from "../../gallery/examples";
import { FactList } from "./FactList";

export default { Normal: <FactList facts={[{ name: "Supplier", value: "Hardware shop" }, { name: "Cost ($)", value: "$120" }]} /> } satisfies Examples;
