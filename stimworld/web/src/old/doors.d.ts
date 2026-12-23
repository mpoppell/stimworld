import type { DayEvent } from "../app/state/agenda";
import type { Item, Stream } from "../app/state/types";

export function openTask(id: number): void;
export function openEventMeeting(event: DayEvent): void;
export function openPlanner(day?: string): void;
export function dragStart(e: PointerEvent, row: HTMLElement, item: Item): void;
export function touchRow(e: PointerEvent, row: HTMLElement, item: Item): void;
export function nudge(item: Item, direction: -1 | 1, row: HTMLElement): void;
export function gmailWizard(step?: number): void;
export function asanaWizard(step?: number): void;
export function scrollToCard(name: string): void;
export function openPalette(): void;
export function drawOldPage(): void;
