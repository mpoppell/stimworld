# Switching Wellbeing off

Part 5 of [Moving Wellbeing into Stimworld](2026-12-25-wellbeing-merge-design.md), as Pops agreed on 25 December 2026, after [taking over](2026-12-25-health-takeover-design.md).

## Why

Once Stimworld has the health log, Wellbeing only gets in the way. Its 28 Health entities still name the medicines for every account, and its Log dose buttons answer with an error. Switching it off removes all of that and leaves one app.

## Decisions (Pops's)

- **A Switch off Wellbeing button** in Settings → Health, available any time after taking over. It says first that Hand back ends.
- **Wellbeing is backed up, then uninstalled,** with its integration and cards. The backup is a normal Home Assistant backup of the Wellbeing app, so it can be restored.
- **Dashboards:** the Wellbeing card on the Home dashboard becomes the Stimworld Health card. The two Dex tiles on the Life dashboard (Log dose, supply left) are replaced by one Health card.
- **The Awake switch stays, under its name** (`switch.wellbeing_pops_awake`), now from Stimworld's integration with the same signals and behaviour. The Wake up automation and the Sleep as Android script keep working unchanged.
- **Outdoors cards** already come from Stimworld (0.39.0).

## How it works

Pressing the button runs these steps, stopping at the first that fails and saying which:

1. **Back up Wellbeing** (a partial Home Assistant backup of its app). If the backup fails, nothing changes.
2. **Move the Awake switch's settings** (its signals) from Wellbeing's integration to Stimworld's, with each switch's entity id.
3. **Remove Wellbeing's integration,** and with it every Wellbeing entity, then reload Stimworld's integration. The Awake switch comes back under the same entity id, and its history continues.
4. **Change the dashboards:** Wellbeing cards become Health cards, and cards showing a removed Wellbeing entity are replaced by one Health card in the same place. Wellbeing's dashboard resources go.
5. **Uninstall the Wellbeing app** and remove its integration's files from the config folder.
6. Stimworld notes that Wellbeing is off. Hand back and the copy settings leave Settings.

Steps 1 to 5 run in Stimworld's Home Assistant integration (`stimworld.switch_off_wellbeing`), which can manage apps through Home Assistant. Stimworld's own app gets no new permissions.

**The Awake switch in Stimworld:** Wellbeing's switch code (`switch.py`, `wake.py`) and its settings form move into Stimworld's integration. The switch tells Stimworld's app when you're up or back asleep, through new key-protected routes that run Wellbeing's engine as before. Its "Back to sleep?" message goes to the phones chosen in Health reminders.

## Approaches considered

1. **The integration does the Home Assistant side (chosen).** It can back up and uninstall through Home Assistant's own app manager, and edit dashboards and entities directly.
2. **The app does it through the Supervisor.** That would need Stimworld's app to have the "manager" role, which lets it install and remove any app: far more power than this one-off needs.

## My calls (Claude's, for Pops to check)

- The switch-off stops at the first failed step and reports it. Steps that already ran stay done; the backup is always first.
- The backup is Home Assistant's own partial backup of the app, named by Home Assistant ("addon_<slug>_<version>").

## Not part of this

New Health features, and pausing reminders from Stimworld.
