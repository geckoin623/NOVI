const MAX_SLOTS = 7;

// Always the same number of slots, so the buttons stay under the finger while paging.
function pageSlots(page: number, pageCount: number): (number | "gap")[] {
	if (pageCount <= MAX_SLOTS) return Array.from({ length: pageCount }, (_, i) => i + 1);
	if (page <= 4) return [1, 2, 3, 4, 5, "gap", pageCount];
	if (page >= pageCount - 3) return [1, "gap", ...Array.from({ length: 5 }, (_, i) => pageCount - 4 + i)];
	return [1, "gap", page - 1, page, page + 1, "gap", pageCount];
}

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
	return (
		<nav className="pager" aria-label={labels.page}>
			<button onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label={labels.newer} title={labels.newer}>
				‹
			</button>
			{pageSlots(page, pageCount).map((slot, i) =>
				slot === "gap" ? (
					<span key={i} className="pager-gap">
						…
					</span>
				) : (
					<button key={i} onClick={() => onChange(slot)} aria-label={`${labels.page} ${slot}`} aria-current={slot === page ? "page" : undefined}>
						{slot}
					</button>
				)
			)}
			<button onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label={labels.older} title={labels.older}>
				›
			</button>
		</nav>
	);
}
