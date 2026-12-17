const MAX_SLOTS = 7;

// Always the same number of slots, so the buttons stay under the finger while paging.
function pageSlots(page: number, pageCount: number): (number | "gap")[] {
	if (pageCount <= MAX_SLOTS) return Array.from({ length: pageCount }, (_, i) => i + 1);
	if (page <= 4) return [1, 2, 3, 4, 5, "gap", pageCount];
	if (page >= pageCount - 3) return [1, "gap", ...Array.from({ length: 5 }, (_, i) => pageCount - 4 + i)];
	return [1, "gap", page - 1, page, page + 1, "gap", pageCount];
}

// Time runs from left to right, as everywhere in the viewer: the oldest page is number 1, the newest comes last.
export function Pager({
	page,
	pageCount,
	onChange,
	labels
}: {
	page: number; // 1-based, 1 is the newest
	pageCount: number;
	onChange: (page: number) => void;
	labels: { newer: string; older: string; page: string };
}) {
	if (pageCount <= 1) return null;
	const fromOldest = (n: number) => pageCount - n + 1;
	const position = fromOldest(page);
	return (
		<nav className="pager" aria-label={labels.page}>
			<button onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label={labels.older} title={labels.older}>
				‹
			</button>
			{pageSlots(position, pageCount).map((slot, i) =>
				slot === "gap" ? (
					<span key={i} className="pager-gap">
						…
					</span>
				) : (
					<button key={i} onClick={() => onChange(fromOldest(slot))} aria-label={`${labels.page} ${slot}`} aria-current={slot === position ? "page" : undefined}>
						{slot}
					</button>
				)
			)}
			<button onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label={labels.newer} title={labels.newer}>
				›
			</button>
		</nav>
	);
}
