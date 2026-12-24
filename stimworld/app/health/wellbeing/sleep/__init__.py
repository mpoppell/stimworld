"""Sleep (sleep)
For: working out nights from what you logged, from sleep apps and from your home.
Remember: a night is named by the morning you wake."""

from .apps import nights_from_sleep_as_android, records_from_life_dashboard  # noqa: F401
from .home import nights_from_awake_switch, nights_from_home  # noqa: F401
from .phases import ASLEEP, PHASES, events, nights_from_segments, smooth, summary, trim  # noqa: F401
