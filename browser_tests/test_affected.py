"""Choosing the browser checks a change affects: everything the change reaches, never less."""
from affected import ALWAYS, choose

COVERS = {"browser_tests/affected.py"}  # what this file checks, for affected.py

MAP = """# Component map

## The app: state

- **store** `app/state/store.ts`: the data. Uses types. Used by Button, TaskSheet, Today, Week, App.
- **agenda** `app/state/agenda.ts`: calendar. Uses store. Used by Schedule, Week.

## The app: atoms

- **Button** `app/atoms/Button.tsx`: a button. Uses store. Used by TaskSheet, Schedule.

## The app: organisms

- **TaskSheet** `app/organisms/TaskSheet.tsx`: a task. Uses Button, store. Used by Sheets.
- **Sheets** `app/organisms/Sheets.tsx`: the sheet host. Uses TaskSheet. Used by App.
- **Schedule** `app/organisms/Schedule.tsx`: the day. Uses agenda, Button. Used by Today.

## The app: pages

- **Today** `app/pages/Today.tsx`: today. Uses Schedule, store. Used by App.
- **Week** `app/pages/Week.tsx`: the week. Uses agenda, store. Used by App.
- **App** `app/pages/App.tsx`: everything. Uses Sheets, Today, Week.

## The Landfall valley: atoms

- **palette** `valley/atoms/palette.ts`: colours. Uses nothing. Used by Today.

## The Landfall valley: panels

- **Today** `valley/panels/Today.tsx`: the valley's list. Uses nothing. Used by Valley.

## The Landfall valley: tools

- **Valley** `valley/tools/Valley.tsx`: the valley. Uses Today.
"""

SAMPLE = {
    "test_sheets.py": {"TaskSheet"},
    "test_week.py": {"Week"},
    "test_today.py": {"Today", "Schedule"},
    "test_frame.py": {"App"},
    "test_valley_panels.py": {"valley/"},
    "test_compare.py": {"browser_tests/compare.py"},
    "test_misc.py": None,  # says nothing: always runs
}

WEB = "stimworld/web/src/"


def pick(*changed):
    return choose(list(changed), MAP, SAMPLE)


def test_a_component_brings_the_checks_of_everything_that_uses_it():
    assert pick(WEB + "app/organisms/TaskSheet.tsx") == sorted({"test_sheets.py", "test_frame.py", "test_misc.py", *ALWAYS})


def test_its_styles_count_as_the_component():
    assert pick(WEB + "app/organisms/TaskSheet.module.css") == pick(WEB + "app/organisms/TaskSheet.tsx")


def test_state_reaches_up_through_its_users():
    got = pick(WEB + "app/state/agenda.ts")
    assert {"test_week.py", "test_today.py", "test_frame.py"} <= set(got) and "test_sheets.py" not in got
    assert "test_valley_panels.py" not in got


def test_a_name_in_both_halves_is_told_apart_by_folder():
    assert "test_valley_panels.py" in pick(WEB + "valley/panels/Today.tsx")
    assert "test_today.py" not in pick(WEB + "valley/panels/Today.tsx")
    assert "test_valley_panels.py" not in pick(WEB + "app/pages/Today.tsx")


def test_shared_setup_or_unknown_files_mean_everything():
    for f in ("stimworld/web/package.json", "stimworld/web/src/styles/base.css", "browser_tests/conftest.py",
              ".github/workflows/build.yaml", "stimworld/web/vite.config.ts", "somewhere/new.txt"):
        assert pick(f) == "all", f


def test_the_server_gets_the_quick_pass():
    assert pick("stimworld/app/work.py") == sorted({"test_misc.py", *ALWAYS})


def test_words_alone_need_no_screens():
    assert pick("docs/superpowers/plans/x.md", "stimworld/CHANGELOG.md", ".github/dependabot.yml") == []


def test_a_test_file_brings_itself_and_a_helper_brings_its_users():
    assert pick("browser_tests/test_week.py") == ["test_week.py"]
    assert pick("browser_tests/compare.py") == ["test_compare.py"]


def test_a_gallery_example_brings_the_gallery_check():
    assert "test_gallery.py" in pick(WEB + "app/atoms/Button.gallery.tsx")


def test_a_valley_file_brings_every_valley_check():
    assert "test_valley_panels.py" in pick(WEB + "valley/atoms/palette.ts")


def test_every_name_a_check_covers_is_in_the_real_map():
    from affected import ROOT, covers_of_files, read_map
    parts = read_map((ROOT / "docs/COMPONENTS.md").read_text())
    known = {("app" if p["area"] == "app" else "valley", p["name"]) for p in parts.values()}
    for test, entries in covers_of_files().items():
        for e in entries or ():
            if e.endswith("/") or e.startswith("browser_tests/"):
                continue
            area, _, name = e.rpartition(":")
            assert (area or "app", name) in known, f"{test} covers {e}, which isn't in the map"


def test_the_real_files_choose_sensibly():
    from affected import ROOT, covers_of_files
    real = lambda *f: choose(list(f), (ROOT / "docs/COMPONENTS.md").read_text(), covers_of_files())  # noqa: E731
    sheet = real(WEB + "app/organisms/TaskSheet.tsx")
    assert "test_sheets.py" in sheet and "test_views.py" in sheet
    assert not [t for t in sheet if t.startswith("test_valley")]
    valley = real(WEB + "valley/atoms/palette.ts")
    assert {"test_valley_panels.py", "test_valley_editor.py", "test_valley_actions.py"} <= set(valley)
    assert "test_week.py" not in valley and "test_settings.py" not in valley
    assert set(real(WEB + "app/state/store.ts")) >= {"test_week.py", "test_sheets.py", "test_settings.py"}
